
import http from "node:http";
import { spawn } from "node:child_process";
import {
  mkdtemp,
  readFile,
  rm,
  writeFile
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 8080);
const MAX_BYTES = 50 * 1024 * 1024;

function run(command, args) {
  return new Promise((resolve, reject) => {
    const process = spawn(command, args, {
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";

    process.stdout.on("data", data => {
      stdout += data.toString();
    });

    process.stderr.on("data", data => {
      stderr += data.toString();
    });

    process.on("error", reject);

    process.on("close", code => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(
          new Error(stderr.slice(-2000) || `exit_${code}`)
        );
      }
    });
  });
}

async function readRequestBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;

    if (size > MAX_BYTES) {
      throw new Error("upload_too_large");
    }

    chunks.push(chunk);
  }

  if (size === 0) {
    throw new Error("empty_upload");
  }

  return Buffer.concat(chunks);
}

async function handle(request, response) {
  const url = new URL(request.url, "http://localhost");

  if (
    request.method === "GET" &&
    url.pathname === "/health"
  ) {
    response.writeHead(200, {
      "content-type": "application/json"
    });

    return response.end(
      JSON.stringify({ ok: true, processor: "ffmpeg" })
    );
  }

  if (
    request.method !== "POST" ||
    !["/probe", "/compress"].includes(url.pathname)
  ) {
    response.writeHead(404);
    return response.end("not_found");
  }

  let directory;

  try {
    const input = await readRequestBody(request);

    directory = await mkdtemp(
      path.join(tmpdir(), "yengaarea-video-")
    );

    const inputPath = path.join(
      directory,
      `${randomUUID()}.input`
    );

    const outputPath = path.join(
      directory,
      "compressed.mp4"
    );

    await writeFile(inputPath, input, {
      mode: 0o600
    });

    const probeOutput = await run("ffprobe", [
      "-v", "error",
      "-show_entries",
      "format=duration:stream=width,height,codec_type",
      "-of", "json",
      inputPath
    ]);

    const metadata = JSON.parse(probeOutput);

    const videoStream = (metadata.streams || [])
      .find(stream => stream.codec_type === "video") || {};

    const duration = Number(
      metadata.format?.duration || 0
    );

    if (
      !Number.isFinite(duration) ||
      duration <= 0
    ) {
      throw new Error("invalid_video");
    }

    if (url.pathname === "/probe") {
      response.writeHead(200, {
        "content-type": "application/json"
      });

      return response.end(
        JSON.stringify({
          duration,
          width: Number(videoStream.width || 0),
          height: Number(videoStream.height || 0)
        })
      );
    }

    await run("ffmpeg", [
      "-hide_banner",
      "-loglevel", "error",
      "-y",
      "-i", inputPath,

      "-map", "0:v:0",
      "-map", "0:a?",

      "-vf",
      "scale='min(1280,iw)':'min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",

      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "27",
      "-pix_fmt", "yuv420p",

      "-c:a", "aac",
      "-b:a", "96k",

      "-movflags", "+faststart",
      "-sn",
      "-dn",
      outputPath
    ]);

    const output = await readFile(outputPath);

    response.writeHead(200, {
      "content-type": "video/mp4",
      "content-length": String(output.length),
      "cache-control": "no-store"
    });

    return response.end(output);

  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "processing_failed";

    response.writeHead(
      message === "upload_too_large" ? 413 : 422,
      { "content-type": "application/json" }
    );

    return response.end(
      JSON.stringify({
        error: "VIDEO_PROCESSING_FAILED",
        detail: message.slice(0, 300)
      })
    );

  } finally {
    if (directory) {
      await rm(directory, {
        recursive: true,
        force: true
      }).catch(() => {});
    }
  }
}

http.createServer((request, response) => {
  handle(request, response).catch(() => {
    if (!response.headersSent) {
      response.writeHead(500);
    }

    response.end("internal_error");
  });
}).listen(PORT, "0.0.0.0", () => {
  console.log(
    `Yenga Area FFmpeg server running on ${PORT}`
  );
});
