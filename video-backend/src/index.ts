
import { DurableObject } from "cloudflare:workers";

interface Env {
  VIDEO_PROCESSOR: DurableObjectNamespace<VideoProcessor>;
  VIDEO_R2: R2Bucket;

  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;

  MAX_SOURCE_BYTES: string;
  MAX_DURATION_SECONDS: string;
  MAX_COMPRESSED_BYTES: string;

  ORIGINAL_TTL_DAYS: string;
  DELIVERY_TTL_DAYS: string;
  RECOVERY_TTL_DAYS: string;

  ALLOWED_ORIGINS: string;
}

type User = { id: string };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8"
    }
  });

function cors(request: Request, env: Env): Headers {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map(x => x.trim());

  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization,Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  });

  if (allowed.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  return headers;
}

function wrap(
  response: Response,
  request: Request,
  env: Env
): Response {
  const headers = new Headers(response.headers);

  cors(request, env).forEach((value, key) => {
    headers.set(key, value);
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function requireUser(
  request: Request,
  env: Env
): Promise<User> {
  const authorization =
    request.headers.get("Authorization") || "";

  if (!authorization.startsWith("Bearer ")) {
    throw new Error("AUTH_REQUIRED");
  }

  const response = await fetch(
    `${env.SUPABASE_URL}/auth/v1/user`,
    {
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        Authorization: authorization
      }
    }
  );

  if (!response.ok) {
    throw new Error("AUTH_INVALID");
  }

  const user = await response.json() as User;

  if (!user?.id) {
    throw new Error("AUTH_INVALID");
  }

  return user;
}

async function supabase(
  env: Env,
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  return fetch(`${env.SUPABASE_URL}${path}`, {
    ...init,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization:
        `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      ...(init.headers || {})
    }
  });
}

const expiryDate = (days: number) =>
  new Date(
    Date.now() + days * 86400000
  ).toISOString();

function errorResponse(error: unknown): Response {
  const message =
    error instanceof Error
      ? error.message
      : "INTERNAL_ERROR";

  const codes: Record<string, number> = {
    AUTH_REQUIRED: 401,
    AUTH_INVALID: 401,
    FILE_REQUIRED: 400,
    INVALID_MEDIA_KIND: 400,
    SOURCE_TOO_LARGE: 413,
    UNSUPPORTED_MEDIA: 415,
    VIDEO_TOO_LONG: 400,
    VIDEO_TOO_SHORT: 400,
    COMPRESSED_TOO_LARGE: 413,
    QUOTA_REJECTED: 429,
    ASSET_NOT_FOUND: 404,
    PROCESSOR_UNAVAILABLE: 503,
    VIDEO_CONTAINER_NOT_READY: 503
  };

  return json(
    {
      error: codes[message]
        ? message
        : "REQUEST_FAILED"
    },
    codes[message] || 500
  );
}

/* ---------------------------------------
   CLOUDFLARE FFmpeg CONTAINER
---------------------------------------- */

export class VideoProcessor
  extends DurableObject<Env> {

  private starting: Promise<void> | undefined;
  private monitoring: Promise<void> | undefined;

  constructor(
    ctx: DurableObjectState,
    env: Env
  ) {
    super(ctx, env);

    const container = ctx.container;

    if (container?.running) {
      void ctx.blockConcurrencyWhile(async () => {
        await container.setInactivityTimeout(
          5 * 60 * 1000
        );

        this.observeExit();
      });
    }
  }

  async fetch(request: Request): Promise<Response> {
    this.starting ??=
      this.startAndWaitForPort().finally(() => {
        this.starting = undefined;
      });

    await this.starting;

    const url = new URL(request.url);
    url.protocol = "http:";
    url.host = "container";

    const forwarded = new Request(url, request);
    forwarded.headers.delete("host");

    return this.ctx.container!
      .getTcpPort(8080)
      .fetch(forwarded);
  }

  private async startAndWaitForPort(): Promise<void> {
    const container = this.ctx.container!;

    if (!container.running) {
      container.start({
        image: container.images.base,
        instance: "lite",
        enableInternet: false
      });
    }

    this.observeExit();

    await container.setInactivityTimeout(
      5 * 60 * 1000
    );

    const port = container.getTcpPort(8080);
    let lastError: unknown;

    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        const response = await port.fetch(
          "http://container/health",
          {
            signal: AbortSignal.timeout(1000)
          }
        );

        await response.body?.cancel();

        if (response.ok) {
          return;
        }

        lastError = new Error(
          `Health check returned ${response.status}`
        );
      } catch (error) {
        lastError = error;
      }

      await scheduler.wait(200);
    }

    throw new Error(
      "VIDEO_CONTAINER_NOT_READY",
      { cause: lastError }
    );
  }

  private observeExit(): void {
    if (this.monitoring) return;

    this.monitoring = this.ctx.container!
      .monitor()
      .then(() => {
        console.log("Video container exited");
      })
      .catch((error: unknown) => {
        console.error("Video container failed:", error);
      })
      .finally(() => {
        this.monitoring = undefined;
      });

    this.ctx.waitUntil(this.monitoring);
  }
}

/* ---------------------------------------
   MAIN WORKER API
---------------------------------------- */

export default {
  async fetch(
    request: Request,
    env: Env
  ): Promise<Response> {

    if (request.method === "OPTIONS") {
      return wrap(
        new Response(null, { status: 204 }),
        request,
        env
      );
    }

    try {
      const url = new URL(request.url);

      /* HEALTH */

      if (
        url.pathname === "/health" &&
        request.method === "GET"
      ) {
        return wrap(
          json({
            ok: true,
            service: "yengaarea-video-api",
            stage: "integration-testing"
          }),
          request,
          env
        );
      }

      /* AUTHENTICATION */

      const user = await requireUser(request, env);

      /* VIDEO UPLOAD */

      if (
        url.pathname === "/api/video/upload" &&
        request.method === "POST"
      ) {
        const form = await request.formData();

        const file = form.get("file");
        const kind = String(
          form.get("media_kind") || ""
        );

        if (!(file instanceof File)) {
          throw new Error("FILE_REQUIRED");
        }

        if (!["post", "story"].includes(kind)) {
          throw new Error("INVALID_MEDIA_KIND");
        }

        if (
          file.size < 1 ||
          file.size >
            Number(env.MAX_SOURCE_BYTES || 52428800)
        ) {
          throw new Error("SOURCE_TOO_LARGE");
        }

        if (
          ![
            "video/mp4",
            "video/quicktime",
            "video/webm",
            "video/3gpp"
          ].includes(file.type)
        ) {
          throw new Error("UNSUPPORTED_MEDIA");
        }

        const input = await file.arrayBuffer();

        const processor = env.VIDEO_PROCESSOR.get(
          env.VIDEO_PROCESSOR.idFromName(
            "ffmpeg-singleton"
          )
        );

        /* PROBE VIDEO */

        const probeResponse = await processor.fetch(
          "https://processor/probe",
          {
            method: "POST",
            body: input
          }
        );

        if (!probeResponse.ok) {
          throw new Error("PROCESSOR_UNAVAILABLE");
        }

        const probe =
          await probeResponse.json() as {
            duration: number;
            width: number;
            height: number;
          };

        const duration = Math.ceil(probe.duration);

        if (
          !Number.isFinite(duration) ||
          duration < 1 ||
          duration >
            Number(env.MAX_DURATION_SECONDS || 180)
        ) {
          throw new Error("VIDEO_TOO_LONG");
        }

        if (
          kind === "story" &&
          (duration < 30 || duration > 59)
        ) {
          throw new Error("VIDEO_TOO_SHORT");
        }

        /* RESERVE DAILY QUOTA */

        const reserve = await supabase(
          env,
          "/rest/v1/rpc/yau_reserve_video_upload",
          {
            method: "POST",
            headers: {
              "content-type": "application/json"
            },
            body: JSON.stringify({
              p_user_id: user.id,
              p_duration_seconds: duration,
              p_media_kind: kind
            })
          }
        );

        if (!reserve.ok) {
          throw new Error("QUOTA_REJECTED");
        }

        const usage = await reserve.json();

        const assetId = crypto.randomUUID();

        const originalKey =
          `${user.id}/original/${assetId}.mp4`;

        const deliveryKey =
          `${user.id}/delivery/${assetId}.mp4`;

        const recoveryPath =
          `${user.id}/${assetId}.mp4`;

        let originalSaved = false;
        let deliverySaved = false;
        let recoverySaved = false;
        let metadataSaved = false;

        try {
          /* COMPRESS */

          const compressedResponse =
            await processor.fetch(
              "https://processor/compress",
              {
                method: "POST",
                body: input
              }
            );

          if (!compressedResponse.ok) {
            throw new Error("PROCESSOR_UNAVAILABLE");
          }

          const compressed =
            await compressedResponse.arrayBuffer();

          if (
            !compressed.byteLength ||
            compressed.byteLength >
              Number(
                env.MAX_COMPRESSED_BYTES || 67108864
              )
          ) {
            throw new Error("COMPRESSED_TOO_LARGE");
          }

          /* R2 ORIGINAL */

          await env.VIDEO_R2.put(
            originalKey,
            input,
            {
              httpMetadata: {
                contentType: file.type
              }
            }
          );

          originalSaved = true;

          /* R2 COMPRESSED */

          await env.VIDEO_R2.put(
            deliveryKey,
            compressed,
            {
              httpMetadata: {
                contentType: "video/mp4"
              }
            }
          );

          deliverySaved = true;

          /* SUPABASE RECOVERY COPY */

          const recovery = await supabase(
            env,
            `/storage/v1/object/yau-video-recovery/${recoveryPath}`,
            {
              method: "POST",
              headers: {
                "content-type": file.type,
                "x-upsert": "false"
              },
              body: input
            }
          );

          if (!recovery.ok) {
            throw new Error("RECOVERY_COPY_FAILED");
          }

          recoverySaved = true;

          /* DATABASE RECORD */

          const now = new Date().toISOString();

          const record = {
            id: assetId,
            owner_id: user.id,
            media_kind: kind,
            source_mime: file.type,
            source_bytes: file.size,
            compressed_bytes: compressed.byteLength,
            duration_seconds: duration,
            usage_day:
              usage?.usage_day || now.slice(0, 10),
            width: probe.width || null,
            height: probe.height || null,
            r2_original_key: originalKey,
            r2_compressed_key: deliveryKey,
            recovery_bucket: "yau-video-recovery",
            recovery_path: recoveryPath,
            status: "ready",
            created_at: now,
            original_expires_at: expiryDate(
              Number(env.ORIGINAL_TTL_DAYS || 90)
            ),
            delivery_expires_at: expiryDate(
              Number(env.DELIVERY_TTL_DAYS || 30)
            ),
            recovery_expires_at: expiryDate(
              Number(env.RECOVERY_TTL_DAYS || 90)
            )
          };

          const inserted = await supabase(
            env,
            "/rest/v1/yau_media_assets",
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                Prefer: "return=representation"
              },
              body: JSON.stringify(record)
            }
          );

          if (!inserted.ok) {
            throw new Error("ASSET_RECORD_FAILED");
          }

          metadataSaved = true;

          return wrap(
            json({
              ok: true,
              asset_id: assetId,
              post_image_url:
                `yau-media://${assetId}.mp4`,
              story_media_path:
                `${user.id}/r2/${assetId}.mp4`,
              duration_seconds: duration,
              compressed_bytes: compressed.byteLength
            }, 201),
            request,
            env
          );

        } catch (error) {

          /* ROLLBACK */

          if (!metadataSaved) {
            if (originalSaved) {
              await env.VIDEO_R2.delete(originalKey);
            }

            if (deliverySaved) {
              await env.VIDEO_R2.delete(deliveryKey);
            }

            if (recoverySaved) {
              await supabase(
                env,
                `/storage/v1/object/yau-video-recovery/${recoveryPath}`,
                { method: "DELETE" }
              );
            }

            await supabase(
              env,
              "/rest/v1/rpc/yau_release_video_upload",
              {
                method: "POST",
                headers: {
                  "content-type": "application/json"
                },
                body: JSON.stringify({
                  p_user_id: user.id,
                  p_duration_seconds: duration,
                  p_usage_day: usage?.usage_day
                })
              }
            );
          }

          throw error;
        }
      }

      /* LINK POST OR STORY */

      if (
        url.pathname === "/api/video/link" &&
        request.method === "POST"
      ) {
        const body = await request.json() as {
          asset_id?: string;
          post_id?: number;
          story_id?: string;
        };

        if (
          !body.asset_id ||
          (!!body.post_id === !!body.story_id)
        ) {
          return wrap(
            json({ error: "INVALID_LINK" }, 400),
            request,
            env
          );
        }

        const patch = body.post_id
          ? { linked_post_id: body.post_id }
          : { linked_story_id: body.story_id };

        const response = await supabase(
          env,
          `/rest/v1/yau_media_assets?id=eq.${encodeURIComponent(body.asset_id)}&owner_id=eq.${user.id}`,
          {
            method: "PATCH",
            headers: {
              "content-type": "application/json",
              Prefer: "return=representation"
            },
            body: JSON.stringify(patch)
          }
        );

        if (!response.ok) {
          return wrap(
            json({ error: "LINK_FAILED" }, 400),
            request,
            env
          );
        }

        const rows =
          await response.json() as unknown[];

        if (!rows.length) {
          throw new Error("ASSET_NOT_FOUND");
        }

        return wrap(
          json({ ok: true }),
          request,
          env
        );
      }

      /* OWNER-ONLY PLAYBACK */

      if (
        url.pathname === "/api/video/play" &&
        request.method === "POST"
      ) {
        const body = await request.json() as {
          asset_id?: string;
        };

        if (!body.asset_id) {
          return wrap(
            json({ error: "ASSET_ID_REQUIRED" }, 400),
            request,
            env
          );
        }

        const response = await supabase(
          env,
          `/rest/v1/yau_media_assets?id=eq.${encodeURIComponent(body.asset_id)}&owner_id=eq.${user.id}&select=r2_compressed_key,status,delivery_expires_at`
        );

        if (!response.ok) {
          throw new Error("ASSET_NOT_FOUND");
        }

        const rows =
          await response.json() as Array<{
            r2_compressed_key: string;
            status: string;
            delivery_expires_at: string;
          }>;

        const asset = rows[0];

        if (
          !asset ||
          asset.status !== "ready" ||
          Date.parse(asset.delivery_expires_at) <
            Date.now()
        ) {
          throw new Error("ASSET_NOT_FOUND");
        }

        const object = await env.VIDEO_R2.get(
          asset.r2_compressed_key
        );

        if (!object) {
          throw new Error("ASSET_NOT_FOUND");
        }

        return wrap(
          new Response(object.body, {
            headers: {
              "content-type": "video/mp4",
              "cache-control": "private, no-store"
            }
          }),
          request,
          env
        );
      }

      /* CANCEL ASSET */

      if (
        url.pathname === "/api/video/cancel" &&
        request.method === "POST"
      ) {
        const body = await request.json() as {
          asset_id?: string;
        };

        if (!body.asset_id) {
          return wrap(
            json({ error: "ASSET_ID_REQUIRED" }, 400),
            request,
            env
          );
        }

        const response = await supabase(
          env,
          `/rest/v1/yau_media_assets?id=eq.${encodeURIComponent(body.asset_id)}&owner_id=eq.${user.id}&select=id,r2_original_key,r2_compressed_key,recovery_path,linked_post_id,linked_story_id`
        );

        if (!response.ok) {
          throw new Error("ASSET_NOT_FOUND");
        }

        const rows = await response.json() as Array<{
          id: string;
          r2_original_key: string;
          r2_compressed_key: string;
          recovery_path: string;
          linked_post_id: number | null;
          linked_story_id: string | null;
        }>;

        const asset = rows[0];

        if (!asset) {
          throw new Error("ASSET_NOT_FOUND");
        }

        if (
          asset.linked_post_id !== null ||
          asset.linked_story_id !== null
        ) {
          return wrap(
            json({ error: "ASSET_ALREADY_LINKED" }, 409),
            request,
            env
          );
        }

        await env.VIDEO_R2.delete([
          asset.r2_original_key,
          asset.r2_compressed_key
        ]);

        await supabase(
          env,
          `/storage/v1/object/yau-video-recovery/${asset.recovery_path}`,
          { method: "DELETE" }
        );

        await supabase(
          env,
          `/rest/v1/yau_media_assets?id=eq.${asset.id}&owner_id=eq.${user.id}`,
          { method: "DELETE" }
        );

        return wrap(
          json({ ok: true }),
          request,
          env
        );
      }

      return wrap(
        json({ error: "NOT_FOUND" }, 404),
        request,
        env
      );

    } catch (error) {
      return wrap(
        errorResponse(error),
        request,
        env
      );
    }
  }
};
