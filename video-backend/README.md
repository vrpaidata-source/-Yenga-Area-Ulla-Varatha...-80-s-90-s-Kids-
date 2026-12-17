# Yenga Area - Video Backend (browser-compressed)

User video select pannum pothey **browser-la compress** aagum. Compress aana MP4 mattum
**private Cloudflare R2**-ku poguthu. Original file engayum save aagaadhu. FFmpeg container thevai illa.

## Flow

1. Browser: video select (max 150 MiB, max 3 min)
2. Browser: compress (MP4 H.264 + AAC, max 1080p, 30 FPS). Already small na skip.
3. `POST /api/video/init`  -> login + quota check, short-lived upload URL
4. `PUT  /api/video/put`   -> compressed MP4 -> R2
5. `POST /api/video/link`  -> post / story-oda attach
6. `POST /api/video/play`  -> signed stream URL (Range support)
7. `POST /api/video/cancel` -> delete asset

## Limits (wrangler.jsonc vars)

| Var | Value |
|---|---|
| MAX_SOURCE_BYTES | 150 MiB (browser check) |
| MAX_DURATION_SECONDS | 180 |
| MAX_COMPRESSED_BYTES | 64 MiB (R2-ku pogura max) |
| MAX_VIDEO_BITRATE_BPS | 8 Mbps (fake duration block) |
| DELIVERY_TTL_DAYS | 30 |

## Secrets (never commit)

```
npx wrangler secret put SUPABASE_URL           # (or keep as var)
npx wrangler secret put SUPABASE_PUBLISHABLE_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put VIDEO_SIGNING_SECRET   # 32+ random characters
```

## Deploy (test pannitu mattum)

```
cd video-backend
npm install
npx wrangler r2 bucket create yengaarea-videos
npm run check
npx wrangler deploy
```

Apram Cloudflare dashboard-la Worker-ku custom domain `video-api.yengaarea.in` connect pannunga.
`yau-media.js`-la `API_BASE` adhe domain-a irukkanum.

## Important

- R2 bucket **private** (public access OFF).
- Worker request body limit: Free/Pro plan 100 MB. Namma max 64 MiB - fit aagum.
- R2 dashboard -> bucket -> Settings -> Lifecycle: "abort incomplete multipart uploads" 1 day.
- Supabase-la `yau_video_browser_compress_migration.sql` run pannanum.
