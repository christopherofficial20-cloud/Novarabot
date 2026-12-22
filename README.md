# NOVARA 2.0

**One System. Endless Possibilities.**

NOVARA is a modular WhatsApp + Discord automation ecosystem with an administration API, dashboard, session management, command plugins and deployment tooling.

## Architecture
- `apps/api`: Fastify API and health endpoint
- `apps/whatsapp`: Baileys engine with protected QR/pairing-code control API
- `apps/discord`: Discord.js control plane (implementation pending)
- `apps/dashboard`: administration UI (implementation pending)
- `packages/commands`: command registry and legacy migration inventory
- PostgreSQL + Redis infrastructure

## Local development
1. Copy `.env.example` to `.env` and replace all placeholder values.
2. Run `npm install`.
3. Run `npm run dev:api`.
4. Check `http://127.0.0.1:3000/health`.

## Security
Never commit `.env`, WhatsApp session files, QR/pairing codes, Discord tokens, API keys or database credentials. Rotate any credential that was previously exposed. Do not expose the API publicly before authentication, authorization, rate limits and TLS are configured.

## Legacy migration
All original Knightbot-MD commands are intended to be preserved and migrated into isolated NOVARA command plugins. Each command must pass compatibility and security tests before it is marked supported. See `packages/commands/legacy-inventory.json`.

## Status
Foundation + first WhatsApp authentication phase. WhatsApp QR/pairing control is implemented but not yet runtime-tested; Discord controls, database migrations, dashboard and legacy command adapters remain pending. Not production-ready.
