# NOVARA Cloudflare Edge Gateway

## Target architecture

- **Railway** remains the authoritative runtime for the Node.js application, Baileys WhatsApp sockets, Discord integration, command handlers, and persistent WhatsApp session volume.
- **Neon PostgreSQL** remains the central relational database. The current schema includes the WhatsApp session registry; Baileys authentication files remain on the Railway volume until a separately tested encrypted PostgreSQL auth adapter and rollback plan exist.
- **Cloudflare Worker** is an HTTP edge gateway. It forwards requests to the Railway service, preserves authorization headers and request bodies, disables caching, and rewrites same-origin Railway redirects to the edge hostname.
- **Cloudflare DNS / security** can front a custom domain after the Worker is validated and the domain is configured.

## Worker endpoints and events

- `/_edge/health`: edge process health only; it does not prove Railway is reachable.
- All other supported HTTP methods are forwarded to `RAILWAY_ORIGIN`.
- `GET /health`: forwarded to Railway and therefore checks the upstream application.
- The existing `*/5 * * * *` scheduled heartbeat is preserved. It pings Railway's `/health` endpoint every five minutes and emits structured logs.

## Safety boundaries

- Do not run Baileys or Discord gateway sockets inside the Worker.
- Do not store WhatsApp auth/session files in Worker memory, KV, or cache.
- Do not cache dashboard, pairing, session, or API responses.
- The Worker forwards the caller's Authorization header to Railway; keep dashboard/session authentication enabled at Railway.
- The Worker uses the non-secret Railway service URL in Wrangler config. No credentials or tokens are embedded in source.
- The current Cloudflare build trigger deploys only `main`; validate the PR before merging. Production deployment replaces the Worker code but retains the configured cron schedule.

## Validation

Run `npm test` to exercise health, missing configuration, request forwarding, redirect rewriting, method restrictions, and heartbeat behavior. After the Worker is deployed, check `/_edge/health` and then `/health` through the Worker hostname. The first checks the edge; the second checks Railway through the edge.
