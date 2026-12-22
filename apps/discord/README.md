# NOVARA Discord Control Center

The Discord.js service registers slash commands automatically at startup (guild-scoped when `DISCORD_GUILD_ID` is set, otherwise globally). It enforces a strict Discord user-ID allowlist via `DISCORD_ADMIN_IDS`.

## Commands

- `/bot-status` — Discord and WhatsApp status
- `/bot-start`, `/bot-stop`, `/bot-restart` — WhatsApp lifecycle
- `/bot-qr` — temporary QR image in an ephemeral reply
- `/bot-pair phone:<country-code-and-number>` — pairing code in an ephemeral reply
- `/bot-help` — command help

Configure `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`, optional `DISCORD_GUILD_ID`, `DISCORD_ADMIN_IDS`, `WHATSAPP_CONTROL_URL`, and the same `WHATSAPP_CONTROL_TOKEN` used by the WhatsApp process.

QR codes and pairing codes are account credentials. Discord responses are ephemeral, but administrators must still avoid screenshots, forwarding, or public sharing. Use only a private server and trusted administrator IDs. Never expose the WhatsApp control port publicly.

The bot does not currently implement log streaming, session export/backup, or role-based authorization; these require additional audited infrastructure.
