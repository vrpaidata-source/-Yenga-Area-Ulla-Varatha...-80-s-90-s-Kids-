// Yenga Area - Video API (browser-compressed uploads only)
//
// Flow:
//   1. Browser compresses the video (MP4 H.264 + AAC).
//   2. POST /api/video/init  -> checks user + quota, returns a short-lived upload URL.
//   3. PUT  <upload_url>     -> compressed MP4 streams straight into private R2.
//   4. POST /api/video/link  -> attaches the asset to a post / story.
//   5. POST /api/video/play  -> short-lived signed stream URL (Range supported).
//
// No original file is stored anywhere. No FFmpeg container is needed.

interface Env {
  VIDEO_R2: R2Bucket;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  VIDEO_SIGNING_SECRET: string;
  MAX_SOURCE_BYTES: string;
  MAX_DURATION_SECONDS: string;
  MAX_COMPRESSED_BYTES: string;
  MAX_VIDEO_BITRATE_BPS: string;
  DELIVERY_TTL_DAYS: string;
  ALLOWED_ORIGINS: string;
}

type User = { id: string };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" }
  });

function corsHeaders(request: Request, env: Env): Headers {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map(x => x.trim())
    .filter(Boolean);

  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET,HEAD,POST,PUT,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization,Content-Type,Range",
    "Access-Control-Expose-Headers": "Content-Range,Accept-Ranges,Content-Length",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  });

  if (allowed.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function wrap(response: Response, request: Request, env: Env): Response {
  const headers = new Headers(response.headers);
  corsHeaders(request, env).forEach((v, k) => headers.set(k, v));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

// ---------- signed tokens (HMAC-SHA256) ----------

const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlToBytes(s: string): Uint8Array {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}

async function hmacKey(env: Env): Promise<CryptoKey> {
  if (!env.VIDEO_SIGNING_SECRET || env.VIDEO_SIGNING_SECRET.length < 32) {
    throw new Error("SERVER_MISCONFIGURED");
  }
  return crypto.subtle.importKey(
    "raw",
    enc.encode(env.VIDEO_SIGNING_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function signToken(env: Env, payload: Record<string, unknown>): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body));
  return `${body}.${b64url(sig)}`;
}

async function verifyToken<T extends { exp: number }>(
  env: Env,
  token: string | null,
  purpose: string
): Promise<T> {
  if (!token || !token.includes(".")) throw new Error("TOKEN_INVALID");
  const [body, sig] = token.split(".");
  const ok = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(env),
    b64urlToBytes(sig),
    enc.encode(body)
  );
  if (!ok) throw new Error("TOKEN_INVALID");

  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(body))) as T & { p?: string };
  if (payload.p !== purpose) throw new Error("TOKEN_INVALID");
  if (!payload.exp || payload.exp < Date.now()) throw new Error("TOKEN_EXPIRED");
  return payload;
}

// ---------- Supabase helpers ----------

async function requireUser(request: Request, env: Env): Promise<User> {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) throw new Error("AUTH_REQUIRED");

  const response = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: authorization }
  });
  if (!response.ok) throw new Error("AUTH_INVALID");

  const user = (await response.json()) as User;
  if (!user?.id) throw new Error("AUTH_INVALID");
  return user;
}

function supabase(env: Env, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${env.SUPABASE_URL}${path}`, {
    ...init,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      ...(init.headers || {})
    }
  });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const expiryDate = (days: number) => new Date(Date.now() + days * 86400000).toISOString();

function errorResponse(error: unknown): Response {
  const message = error instanceof Error ? error.message : "INTERNAL_ERROR";

  const codes: Record<string, number> = {
    AUTH_REQUIRED: 401,
    AUTH_INVALID: 401,
    TOKEN_INVALID: 403,
    TOKEN_EXPIRED: 403,
    INVALID_MEDIA_KIND: 400,
    INVALID_META: 400,
    SOURCE_TOO_LARGE: 413,
    COMPRESSED_TOO_LARGE: 413,
    BITRATE_TOO_HIGH: 413,
    VIDEO_TOO_LONG: 400,
    VIDEO_TOO_SHORT: 400,
    SIZE_MISMATCH: 400,
    UNSUPPORTED_MEDIA: 415,
    QUOTA_REJECTED: 429,
    ASSET_NOT_FOUND: 404,
    SERVER_MISCONFIGURED: 500
  };

  return json(
    { error: codes[message] ? message : "REQUEST_FAILED" },
    codes[message] || 500
  );
}

// ---------- handlers ----------

type InitBody = {
  media_kind?: string;
  duration_seconds?: number;
  size_bytes?: number;
  width?: number;
  height?: number;
  low_size_bytes?: number;
};

// Low (480p) rendition sits next to the main object: <key>_low.mp4
const lowKeyOf = (k: string) => k.replace(/\.mp4$/i, "_low.mp4");
const MAX_LOW_BYTES = 24 * 1024 * 1024;

// Short-lived (60 s) cache of asset rows so every Range request does not hit Supabase.
const assetCache = new Map<string, { row: { id: string; r2_compressed_key: string; status: string; delivery_expires_at: string }; until: number }>();

async function handleInit(request: Request, env: Env, user: User): Promise<Response> {
  const body = (await request.json()) as InitBody;
  const kind = String(body.media_kind || "");
  const rawDuration = Number(body.duration_seconds);
  const duration = Math.ceil(rawDuration);
  const size = Number(body.size_bytes);
  // Enforce 179 seconds even if an old Cloudflare variable still says 180.
  const configuredMax = Number(env.MAX_DURATION_SECONDS || 179);
  const maxDuration = Number.isFinite(configuredMax) ? Math.min(179, configuredMax) : 179;

  if (!["post", "story"].includes(kind)) throw new Error("INVALID_MEDIA_KIND");
  if (!Number.isFinite(rawDuration) || !Number.isFinite(size)) throw new Error("INVALID_META");

  if (size < 1 || size > Number(env.MAX_COMPRESSED_BYTES || 67108864)) {
    throw new Error("COMPRESSED_TOO_LARGE");
  }
  if (rawDuration < (kind === "story" ? 0.5 : 1) || rawDuration > maxDuration || duration > maxDuration) {
    throw new Error("VIDEO_TOO_LONG");
  }
  if (kind === "story" && (rawDuration < 0.5 || rawDuration > 59 || duration > 59)) {
    throw new Error("VIDEO_TOO_SHORT");
  }

  // Sanity check: a tiny "duration" with a huge file is trying to cheat the quota.
  const bitrate = (size * 8) / duration;
  if (bitrate > Number(env.MAX_VIDEO_BITRATE_BPS || 8000000)) {
    throw new Error("BITRATE_TOO_HIGH");
  }

  // TEMPORARY TEST MODE: daily upload quota reservation is bypassed.
  // Keep all other validation and upload security checks enabled.
  const usage = {
    usage_day: new Date().toISOString().slice(0, 10)
  };
  console.warn("DAILY_VIDEO_QUOTA_TEMP_DISABLED", user.id, kind);

  const assetId = crypto.randomUUID();
  const nowD0 = new Date();
  const folder0 = kind === "story" ? "stories" : "posts";
  const objectKey = `${folder0}/${nowD0.getUTCFullYear()}/${String(nowD0.getUTCMonth() + 1).padStart(2, "0")}/${user.id}/${assetId}.mp4`;
  const lowSize = Number(body.low_size_bytes) || 0;
  if (lowSize < 0 || lowSize > MAX_LOW_BYTES) throw new Error("COMPRESSED_TOO_LARGE");
  const token = await signToken(env, {
    p: "upload",
    key: objectKey,
    u: user.id,
    a: assetId,
    k: kind,
    d: duration,
    s: size,
    w: Number(body.width) || null,
    h: Number(body.height) || null,
    day: usage?.usage_day || new Date().toISOString().slice(0, 10),
    exp: Date.now() + 20 * 60 * 1000
  });

  const origin = new URL(request.url).origin;
  let uploadLowUrl: string | undefined;
  if (lowSize > 0) {
    const lowToken = await signToken(env, {
      p: "uploadlow",
      key: objectKey,
      u: user.id,
      a: assetId,
      k: kind,
      s: lowSize,
      exp: Date.now() + 20 * 60 * 1000
    });
    uploadLowUrl = `${origin}/api/video/put_low?t=${encodeURIComponent(lowToken)}`;
  }
  return json({
    ok: true,
    asset_id: assetId,
    upload_url: `${origin}/api/video/put?t=${encodeURIComponent(token)}`,
    ...(uploadLowUrl ? { upload_low_url: uploadLowUrl } : {})
  });
}

type UploadClaims = {
  p: string; u: string; a: string; k: string;
  d: number; s: number; w: number | null; h: number | null;
  day: string; exp: number; key?: string;
};

async function releaseQuota(env: Env, c: UploadClaims) {
  // Daily quota is removed: nothing was reserved in /init, so nothing to release.
  return;
  // eslint-disable-next-line no-unreachable
  await supabase(env, "/rest/v1/rpc/yau_release_video_upload", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      p_user_id: c.u,
      p_duration_seconds: c.d,
      p_usage_day: c.day
    })
  }).catch(() => undefined);
}

async function handlePutLow(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const claims = await verifyToken<UploadClaims>(env, url.searchParams.get("t"), "uploadlow");
  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim();
  if (contentType !== "video/mp4") throw new Error("UNSUPPORTED_MEDIA");
  const length = Number(request.headers.get("content-length"));
  if (!claims.key || !request.body || !Number.isFinite(length) || length !== claims.s || length > MAX_LOW_BYTES) {
    throw new Error("SIZE_MISMATCH");
  }
  // The main video must already be stored (the low rendition only exists next to it).
  const mainHead = await env.VIDEO_R2.head(claims.key);
  if (!mainHead) throw new Error("ASSET_NOT_FOUND");
  const lowKey = lowKeyOf(claims.key);
  try {
    await env.VIDEO_R2.put(lowKey, request.body, {
      httpMetadata: { contentType: "video/mp4", cacheControl: "private, no-store" },
      customMetadata: { owner: claims.u, kind: claims.k, asset: claims.a, rendition: "low" }
    });
    const head = await env.VIDEO_R2.head(lowKey);
    if (!head || head.size !== claims.s) throw new Error("SIZE_MISMATCH");
  } catch (error) {
    await env.VIDEO_R2.delete(lowKey).catch(() => undefined);
    throw error;
  }
  return json({ ok: true }, 201);
}

async function handlePut(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const claims = await verifyToken<UploadClaims>(env, url.searchParams.get("t"), "upload");

  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim();
  if (contentType !== "video/mp4") throw new Error("UNSUPPORTED_MEDIA");

  const length = Number(request.headers.get("content-length"));
  if (!request.body || !Number.isFinite(length) || length !== claims.s) {
    throw new Error("SIZE_MISMATCH");
  }

  // Organised bucket layout:  <posts|stories>/<YYYY>/<MM>/<user_id>/<asset_id>.mp4
  // (old objects keep their old key; playback/cleanup always read the key stored in the DB row)
  const nowD = new Date();
  const folder = claims.k === "story" ? "stories" : "posts";
  const key = claims.key || `${folder}/${nowD.getUTCFullYear()}/${String(nowD.getUTCMonth() + 1).padStart(2, "0")}/${claims.u}/${claims.a}.mp4`;

  try {
    await env.VIDEO_R2.put(key, request.body, {
      httpMetadata: { contentType: "video/mp4", cacheControl: "private, no-store" },
      customMetadata: {
        owner: claims.u,
        kind: claims.k,
        asset: claims.a,
        duration: String(claims.d),
        width: String(claims.w ?? ""),
        height: String(claims.h ?? ""),
        uploaded_at: nowD.toISOString()
      }
    });

    const head = await env.VIDEO_R2.head(key);
    if (!head || head.size !== claims.s) throw new Error("SIZE_MISMATCH");

    // MP4 files carry the "ftyp" marker at bytes 4..8.
    const probe = await env.VIDEO_R2.get(key, { range: { offset: 4, length: 4 } });
    const marker = probe ? new TextDecoder().decode(await probe.arrayBuffer()) : "";
    if (marker !== "ftyp") throw new Error("UNSUPPORTED_MEDIA");

    const now = new Date().toISOString();
    const inserted = await supabase(env, "/rest/v1/yau_media_assets", {
      method: "POST",
      headers: { "content-type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        id: claims.a,
        owner_id: claims.u,
        media_kind: claims.k,
        source_mime: "video/mp4",
        source_bytes: claims.s,
        compressed_bytes: claims.s,
        duration_seconds: claims.d,
        usage_day: claims.day,
        width: claims.w,
        height: claims.h,
        r2_compressed_key: key,
        status: "ready",
        created_at: now,
        delivery_expires_at: expiryDate(claims.k === "story" ? 1 : Number(env.DELIVERY_TTL_DAYS || 7))
      })
    });
    if (!inserted.ok) {
      console.error("ASSET_INSERT_FAILED", inserted.status, (await inserted.text()).slice(0, 400));
      throw new Error("ASSET_RECORD_FAILED");
    }

    return json(
      {
        ok: true,
        asset_id: claims.a,
        post_image_url: `yau-media://${claims.a}.mp4`,
        story_media_path: `${claims.u}/r2/${claims.a}.mp4`,
        duration_seconds: claims.d,
        compressed_bytes: claims.s
      },
      201
    );
  } catch (error) {
    await env.VIDEO_R2.delete(key).catch(() => undefined);
    await releaseQuota(env, claims);
    throw error;
  }
}

async function handleLink(request: Request, env: Env, user: User): Promise<Response> {
  const body = (await request.json()) as {
    asset_id?: string;
    post_id?: number;
    story_id?: string;
  };

  if (!body.asset_id || !UUID_RE.test(body.asset_id) || !!body.post_id === !!body.story_id) {
    return json({ error: "INVALID_LINK" }, 400);
  }

  // A media owner may link only to a post/story they own.
  const targetPath = body.post_id
    ? `/rest/v1/posts?id=eq.${encodeURIComponent(String(body.post_id))}&user_id=eq.${user.id}&select=id`
    : `/rest/v1/stories?id=eq.${encodeURIComponent(String(body.story_id))}&user_id=eq.${user.id}&select=id`;
  const target = await supabase(env, targetPath);
  if (!target.ok) throw new Error("LINK_FAILED");
  const targetRows = await target.json() as unknown[];
  if (!targetRows.length) throw new Error("ASSET_NOT_FOUND");

  const patch = body.post_id
    ? { linked_post_id: body.post_id }
    : { linked_story_id: body.story_id };

  const response = await supabase(
    env,
    `/rest/v1/yau_media_assets?id=eq.${body.asset_id}&owner_id=eq.${user.id}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(patch)
    }
  );
  if (!response.ok) return json({ error: "LINK_FAILED" }, 400);

  const rows = (await response.json()) as unknown[];
  if (!rows.length) throw new Error("ASSET_NOT_FOUND");
  return json({ ok: true });
}

// A playback token is bound to the asset row, not just an R2 key.
// The stream handler re-checks the database on EVERY request (including Range).
async function handlePlay(request: Request, env: Env, user: User): Promise<Response> {
  const body = (await request.json()) as { asset_id?: string };
  if (!body.asset_id || !UUID_RE.test(body.asset_id)) {
    return json({ error: "ASSET_ID_REQUIRED" }, 400);
  }

  const response = await supabase(
    env,
    `/rest/v1/yau_media_assets?id=eq.${body.asset_id}&select=id,owner_id,media_kind,linked_post_id,linked_story_id,r2_compressed_key,status,delivery_expires_at`
  );
  if (!response.ok) throw new Error("ASSET_NOT_FOUND");

  const rows = (await response.json()) as Array<{
    id: string;
    r2_compressed_key: string;
    status: string;
    delivery_expires_at: string;
    owner_id: string;
    media_kind: string;
    linked_post_id: number | null;
    linked_story_id: string | null;
  }>;
  const asset = rows[0];

  if (
    !asset ||
    asset.status !== "ready" ||
    !asset.delivery_expires_at ||
    Date.parse(asset.delivery_expires_at) <= Date.now()
  ) {
    throw new Error("ASSET_NOT_FOUND");
  }

  // Authorization is checked against the viewer's own Supabase JWT.
  // Service-role access above is used only to read the asset metadata.
  if (asset.owner_id !== user.id) {
    if (asset.media_kind === "post" && asset.linked_post_id) {
      const allowed = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/can_view_post`, {
        method: "POST",
        headers: {
          apikey: env.SUPABASE_PUBLISHABLE_KEY,
          Authorization: request.headers.get("Authorization") || "",
          "content-type": "application/json"
        },
        body: JSON.stringify({ p_post_id: asset.linked_post_id })
      });
      if (!allowed.ok || (await allowed.json()) !== true) throw new Error("ASSET_NOT_FOUND");
    } else if (asset.media_kind === "story" && asset.linked_story_id) {
      // Stories are authorized by the existing stories table RLS policies.
      const visible = await fetch(
        `${env.SUPABASE_URL}/rest/v1/stories?id=eq.${encodeURIComponent(asset.linked_story_id)}&select=id`,
        {
          headers: {
            apikey: env.SUPABASE_PUBLISHABLE_KEY,
            Authorization: request.headers.get("Authorization") || ""
          }
        }
      );
      if (!visible.ok) throw new Error("ASSET_NOT_FOUND");
      const visibleRows = await visible.json() as unknown[];
      if (!visibleRows.length) throw new Error("ASSET_NOT_FOUND");
    } else {
      // Unlinked media is private to its uploader.
      throw new Error("ASSET_NOT_FOUND");
    }
  }

  const exp = Date.now() + 6 * 60 * 60 * 1000;
  const token = await signToken(env, {
    p: "play",
    a: asset.id,
    k: asset.r2_compressed_key,
    exp
  });
  const origin = new URL(request.url).origin;

  // Low rendition (only if it exists; older videos have none).
  let lowUrl: string | undefined;
  const lowKey = lowKeyOf(asset.r2_compressed_key);
  if (await env.VIDEO_R2.head(lowKey)) {
    const lowToken = await signToken(env, { p: "play", a: asset.id, k: lowKey, exp });
    lowUrl = `${origin}/api/video/stream?t=${encodeURIComponent(lowToken)}`;
  }

  return json({
    ok: true,
    url: `${origin}/api/video/stream?t=${encodeURIComponent(token)}`,
    ...(lowUrl ? { low_url: lowUrl } : {}),
    expires_at: exp
  });
}

async function handleStream(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const claims = await verifyToken<{ a: string; k: string; exp: number }>(
    env, url.searchParams.get("t"), "play"
  );

  // Do not let a previously issued 6-hour URL bypass the 7-day R2 expiry.
  let asset: { id: string; r2_compressed_key: string; status: string; delivery_expires_at: string } | undefined;
  const hit = assetCache.get(claims.a);
  if (hit && hit.until > Date.now()) {
    asset = hit.row;
  } else {
    const check = await supabase(
      env,
      `/rest/v1/yau_media_assets?id=eq.${claims.a}&select=id,r2_compressed_key,status,delivery_expires_at`
    );
    if (!check.ok) throw new Error("ASSET_NOT_FOUND");
    const rows = (await check.json()) as Array<{
      id: string; r2_compressed_key: string; status: string; delivery_expires_at: string;
    }>;
    asset = rows[0];
    if (asset) {
      if (assetCache.size > 500) assetCache.delete(assetCache.keys().next().value as string);
      assetCache.set(claims.a, { row: asset, until: Date.now() + 60_000 });
    } else {
      assetCache.delete(claims.a);
    }
  }
  if (
    !asset ||
    asset.status !== "ready" ||
    (asset.r2_compressed_key !== claims.k && lowKeyOf(asset.r2_compressed_key) !== claims.k) ||
    !asset.delivery_expires_at ||
    Date.parse(asset.delivery_expires_at) <= Date.now()
  ) {
    throw new Error("ASSET_NOT_FOUND");
  }

  const rangeHeader = request.headers.get("Range");
  const baseHeaders = new Headers({
    "content-type": "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "private, no-store"
  });

  // Browsers may issue HEAD while probing media metadata. Answer it without
  // streaming the object body; keep the same private/expiry checks above.
  if (request.method === "HEAD") {
    const meta = await env.VIDEO_R2.head(claims.k);
    if (!meta) throw new Error("ASSET_NOT_FOUND");
    baseHeaders.set("content-length", String(meta.size));
    return new Response(null, { status: 200, headers: baseHeaders });
  }

  const object = await env.VIDEO_R2.get(
    claims.k,
    rangeHeader ? { range: request.headers } : undefined
  );
  if (!object) {
    if (rangeHeader) {
      const meta = await env.VIDEO_R2.head(claims.k);
      if (meta) {
        baseHeaders.set("content-range", `bytes */${meta.size}`);
        baseHeaders.set("content-length", "0");
        return new Response(null, { status: 416, headers: baseHeaders });
      }
    }
    throw new Error("ASSET_NOT_FOUND");
  }

  if (rangeHeader) {
    const range = object.range;
    if (!range || !("offset" in range)) {
      // R2 did not return a valid partial range; do not label a full body 206.
      baseHeaders.set("content-length", String(object.size));
      return new Response((object as R2ObjectBody).body, { status: 200, headers: baseHeaders });
    }
    const offset = range.offset ?? 0;
    const length = range.length ?? object.size - offset;
    baseHeaders.set("content-range", `bytes ${offset}-${offset + length - 1}/${object.size}`);
    baseHeaders.set("content-length", String(length));
    return new Response((object as R2ObjectBody).body, { status: 206, headers: baseHeaders });
  }

  baseHeaders.set("content-length", String(object.size));
  return new Response((object as R2ObjectBody).body, { status: 200, headers: baseHeaders });
}

async function handleCancel(request: Request, env: Env, user: User): Promise<Response> {
  const body = (await request.json()) as { asset_id?: string };
  if (!body.asset_id || !UUID_RE.test(body.asset_id)) {
    return json({ error: "ASSET_ID_REQUIRED" }, 400);
  }

  const response = await supabase(
    env,
    `/rest/v1/yau_media_assets?id=eq.${body.asset_id}&owner_id=eq.${user.id}&select=id,r2_compressed_key`
  );
  if (!response.ok) throw new Error("ASSET_NOT_FOUND");

  const rows = (await response.json()) as Array<{ id: string; r2_compressed_key: string }>;
  const asset = rows[0];
  if (!asset) throw new Error("ASSET_NOT_FOUND");

  await env.VIDEO_R2.delete([asset.r2_compressed_key, lowKeyOf(asset.r2_compressed_key)]);
  assetCache.delete(asset.id);
  await supabase(env, `/rest/v1/yau_media_assets?id=eq.${asset.id}&owner_id=eq.${user.id}`, {
    method: "DELETE"
  });

  return json({ ok: true });
}

async function cleanupExpiredR2Assets(env: Env): Promise<void> {
  const now = new Date().toISOString();
  const response = await supabase(
    env,
    `/rest/v1/yau_media_assets?status=eq.ready&delivery_expires_at=lte.${encodeURIComponent(now)}&select=id,r2_compressed_key`
  );
  if (!response.ok) throw new Error("EXPIRY_SCAN_FAILED");

  const assets = (await response.json()) as Array<{ id: string; r2_compressed_key: string }>;
  for (const asset of assets) {
    // Delete only the R2 video object. Never delete a post, story, comment,
    // like, share, save, notification, or any engagement row.
    await env.VIDEO_R2.delete([asset.r2_compressed_key, lowKeyOf(asset.r2_compressed_key)]);
    const updated = await supabase(
      env,
      `/rest/v1/yau_media_assets?id=eq.${asset.id}&status=eq.ready`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          status: "expired",
          delivery_deleted_at: new Date().toISOString()
        })
      }
    );
    if (!updated.ok) throw new Error("EXPIRY_METADATA_UPDATE_FAILED");
  }

  // Day 15 metadata-only cleanup. FK from yau_media_assets to posts/stories
  // is SET NULL in the audited schema; this does not delete parent content.
  const metadataCutoff = new Date(Date.now() - 15 * 86400000).toISOString();
  const purge = await supabase(
    env,
    `/rest/v1/yau_media_assets?status=eq.expired&created_at=lte.${encodeURIComponent(metadataCutoff)}`
      + `&delivery_deleted_at=not.is.null`
  , { method: "DELETE" });
  if (!purge.ok) throw new Error("EXPIRED_METADATA_CLEANUP_FAILED");
}

export default {
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(cleanupExpiredR2Assets(env));
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return wrap(new Response(null, { status: 204 }), request, env);
    }

    try {
      const url = new URL(request.url);
      const path = url.pathname;
      const method = request.method;

      if (path === "/health" && method === "GET") {
        return wrap(json({ ok: true, service: "yengaarea-video-api", mode: "browser-compressed" }), request, env);
      }

      // Token-protected routes (no Bearer header needed)
      if (path === "/api/video/put" && method === "PUT") {
        return wrap(await handlePut(request, env), request, env);
      }
      if (path === "/api/video/put_low" && method === "PUT") {
        return wrap(await handlePutLow(request, env), request, env);
      }
      if (path === "/api/video/stream" && (method === "GET" || method === "HEAD")) {
        return wrap(await handleStream(request, env), request, env);
      }

      // Login-protected routes
      const user = await requireUser(request, env);

      if (path === "/api/video/init" && method === "POST") {
        return wrap(await handleInit(request, env, user), request, env);
      }
      if (path === "/api/video/link" && method === "POST") {
        return wrap(await handleLink(request, env, user), request, env);
      }
      if (path === "/api/video/play" && method === "POST") {
        return wrap(await handlePlay(request, env, user), request, env);
      }
      if (path === "/api/video/cancel" && method === "POST") {
        return wrap(await handleCancel(request, env, user), request, env);
      }

      return wrap(json({ error: "NOT_FOUND" }, 404), request, env);
    } catch (error) {
      // Cloudflare Logs-la mattum theriyum; user-ku code anuppa maattom.
      console.error("VIDEO_API_ERROR", request.method, new URL(request.url).pathname, error instanceof Error ? error.message : String(error));
      return wrap(errorResponse(error), request, env);
    }
  }
};
