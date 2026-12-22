# NOVARA migration plan

## Source repositories
- Legacy WhatsApp source: https://github.com/christopherofficial20-cloud/Knightbot-MD
- Destination: https://github.com/christopherofficial20-cloud/Novarabot

## Inventory
The legacy repository contains 106 command files under `commands/`, plus shared libraries, configuration, and a Baileys-based WhatsApp runtime.

## Migration rules
1. Keep the legacy repository unchanged as the recovery source.
2. Never migrate session credentials, auth-state files, API secrets, or private tokens.
3. Move command files in batches into `src/platforms/whatsapp/commands/`.
4. Adapt legacy handlers to a shared command contract; do not blindly copy handlers with incompatible imports.
5. Add Discord-native commands separately while sharing platform-independent services.
6. Test each command batch before enabling it in production.

## Target layout
- `src/platforms/whatsapp`: Baileys connection and WhatsApp command adapter.
- `src/platforms/discord`: Discord client, slash commands, and event handlers.
- `src/core`: shared command registry, permissions, configuration, logging.
- `src/services`: reusable AI, media, moderation, and utility services.
- `sessions/`: runtime-only credentials; excluded from Git.
- `docs/`: setup, deployment, and migration documentation.

## Deployment
Use separate Railway/Render services or separate start commands for WhatsApp and Discord. Store all tokens and session material in the host's secret/environment-variable manager. Do not commit `.env` or session folders.
