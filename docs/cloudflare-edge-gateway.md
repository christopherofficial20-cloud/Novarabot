# NOVARA Cloudflare Edge Gateway and R2 Logs

## Target architecture

- **Railway** remains the authoritative runtime for the Node.js application, Baileys WhatsApp sockets, Discord integration, command handlers, and persistent WhatsApp session volume.
- **Neon PostgreSQL** remains the central relational database. Baileys authentication files remain on the Railway volume until a separately tested encrypted PostgreSQL auth adapter and rollback plan exist.
- **Cloudflare Worker** is an HTTP edge gateway. It forwards requests to Railway, preserves authorization headers and request bodies, disables caching, and rewrites same-origin Railway redirects to the edge hostname.
- **Cloudflare R2** stores minimal operational log records from the Worker. The R2 binding is named `NOVARA_LOGS` and points to bucket `novara-logs`.

## R2 log collection

- Each HTTP request stores only event type, method, response status, duration, and timestamp.
- The five-minute Railway heartbeat stores its structured success/failure event.
- Request URLs, query strings, headers, bodies, authorization values, WhatsApp messages, credentials, and session material are never written to R2.
- R2 writes run through `ctx.waitUntil()` so they do not delay the user-facing HTTP response.
- R2 write failures are emitted to the Worker console and do not fail the proxied request.
- R2 lifecycle rule expires objects under `logs/` after 30 days. The default multipart-abort rule is retained.

## Worker endpoints and events

- `/_edge/health`: edge process health only; it does not prove Railway is reachable.
- All other supported HTTP methods are forwarded to `RAILWAY_ORIGIN`.
- `GET /health`: forwarded to Railway and therefore checks the upstream application.
- The existing `*/5 * * * *` scheduled heartbeat is preserved.

## Safety boundaries

- Do not run Baileys or Discord gateway sockets inside the Worker.
- Do not store WhatsApp auth/session files in Worker memory, KV, or cache.
- Do not cache dashboard, pairing, session, or API responses.
- The Worker forwards the caller's Authorization header to Railway; keep dashboard/session authentication enabled at Railway.
- The Worker uses the non-secret Railway service URL in Wrangler config. No credentials or tokens are embedded in source.
- The R2 bucket is private; do not enable public bucket access or add a public custom domain.
- The current Cloudflare build trigger deploys only `main`; validate the PR before merging.

## Validation

Run `npm test` to exercise health, missing configuration, request forwarding, redirect rewriting, method restrictions, heartbeat behavior, and minimal R2 logging. After deployment, check `/_edge/health` and then `/health` through the Worker hostname, then verify that R2 objects appear under `logs/YYYY/MM/DD/`.
