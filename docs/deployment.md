# Deployment on Railway / Render

Create two services from the same GitHub repository to keep WhatsApp and Discord isolated.

## WhatsApp service
- Start command: `npm run start:whatsapp`
- Environment: `PLATFORMS=whatsapp`
- Add `WHATSAPP_PAIRING_NUMBER` in international format without a plus sign.
- Mount a persistent private disk at the path used by `WHATSAPP_SESSION_DIR` (default `./sessions/whatsapp`).
- Read the pairing code from service logs and enter it in WhatsApp Linked Devices.

## Discord service
- Start command: `npm run start:discord`
- Environment: `PLATFORMS=discord`
- Set `DISCORD_BOT_TOKEN` and `DISCORD_CLIENT_ID`.
- In Discord Developer Portal, enable Message Content Intent if using prefix commands.
- Invite the bot with only the permissions it needs.

## Health and verification
Run `npm ci`, `npm run check`, and `npm test` before deploying. Keep credentials in the provider's secret manager, never in GitHub.
