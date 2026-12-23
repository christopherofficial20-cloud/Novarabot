# NOVARA

WhatsApp automation bot with a Discord-based customer support center.

## Current foundation
- WhatsApp Multi-Device connection via Baileys
- Discord support center (private tickets, staff assignment, close/archive)
- Independent platform start commands
- Environment-based secrets (no credentials committed)
- Legacy migration plan for all 106 Knightbot-MD command files

## Discord support setup
1. Create a role for your support team in your Discord server.
2. Invite the NOVARA bot with the `bot` and `applications.commands` scopes.
3. Grant the bot permissions to view channels, send messages, read message history, manage channels, and use application commands.
4. Set `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`, and `DISCORD_GUILD_ID` in Railway.
5. Set `SUPPORT_STAFF_ROLE_ID` to the support role ID. This is required for private ticket access.
6. Optionally set `SUPPORT_CATEGORY_ID` to the category where ticket channels should be created.
7. Restart the service. Use `/support` in the Discord server to open a private ticket. Staff can use `/ticket-claim`; the ticket owner or staff can use `/ticket-close`.

The `/support` command creates a private channel visible only to the requester, the configured staff role, and the bot. Staff and the requester can discuss the issue there. Closed tickets remain visible to staff as an archive, while the requester loses access.

## Setup
1. Use Node.js 22.15 or newer.
2. Copy `.env.example` to `.env`.
3. Fill in the platform credentials you intend to use.
4. Run `npm install`.
5. Run `npm start` for both enabled platforms, or `npm run start:whatsapp` / `npm run start:discord`.

## Security
Never commit `.env`, WhatsApp sessions, Discord tokens, or provider API keys. Store production secrets in Railway/Render environment variables.

## Migration
See [docs/migration-plan.md](docs/migration-plan.md). The original Knightbot-MD repository remains unchanged as the recovery source.
