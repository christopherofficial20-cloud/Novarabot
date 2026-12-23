# NOVARA

NOVARA is a WhatsApp automation bot with a Discord-based customer support center and a shared command registry.

## Features
- WhatsApp Multi-Device connection via Baileys
- Discord support center with private tickets, staff assignment, close/archive
- NOVARA-native commands and staged migration of all 106 Knightbot-MD commands
- Independent WhatsApp and Discord runtime configuration
- Environment-based secrets; no credentials committed

## Discord support setup
1. Create a role for your support team in your Discord server.
2. Invite NOVARA with the `bot` and `applications.commands` scopes.
3. Grant channel view/send/history/manage permissions and application commands.
4. Set `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`, and `DISCORD_GUILD_ID` in Railway.
5. Set `SUPPORT_STAFF_ROLE_ID` to the support role ID.
6. Optionally set `SUPPORT_CATEGORY_ID`.
7. Restart the service and use `/support` to open a private ticket. Staff can use `/ticket-claim`; the requester or staff can use `/ticket-close`.

Closed tickets remain visible to staff as an archive, while the requester loses access.

## Setup
- Node.js 22.15 or newer
- Run `npm install`
- Copy `.env.example` to `.env` and set credentials
- Run `npm start`
- Run `npm run check` and `npm test` before deployment

## Deployment
Use separate Railway or Render services when possible. Set `PLATFORMS=whatsapp` for the WhatsApp worker and `PLATFORMS=discord` for the Discord support worker. Store tokens only in the host's secret/environment-variable manager. Use persistent storage for WhatsApp sessions.

## Legacy command migration
All 106 Knightbot-MD command source files are preserved under `src/legacy/knightbot/commands` as isolated migration inputs. See [docs/migration-plan.md](docs/migration-plan.md) and [docs/command-migration.md](docs/command-migration.md).

Never commit `.env`, WhatsApp sessions, Discord tokens, or provider API keys.
