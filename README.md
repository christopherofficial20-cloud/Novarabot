# NOVARA Bot

NOVARA is a unified WhatsApp + Discord bot with a shared command registry and platform-specific adapters.

## Requirements
- Node.js 20+
- WhatsApp account for Baileys pairing
- Discord application + bot token (enable **Message Content Intent** in the Developer Portal for prefix commands)

## Setup
1. Clone the repository.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set the platform credentials.
4. Start both platforms with `npm start`, or one platform with `npm run start:whatsapp` / `npm run start:discord`.
5. Run `npm test` and `npm run check` before deployment.

The default command prefix is `.`. Example: `.help`, `.ping`, `.about`.

## Deployment
Use separate Railway or Render services for WhatsApp and Discord when possible. Configure the same GitHub repository but set `PLATFORMS=whatsapp` for one service and `PLATFORMS=discord` for the other. Store tokens and session data only in the host's secret/environment-variable manager. Use a persistent volume for `WHATSAPP_SESSION_DIR`; ephemeral storage can cause repeated pairing.

## Legacy migration
All 106 Knightbot-MD command files are included under `src/legacy/knightbot/commands`. They are quarantined as migration inputs and are not loaded automatically. See `src/legacy/knightbot/README.md` and `docs/command-migration.md`.
