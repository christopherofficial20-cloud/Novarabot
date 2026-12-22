# NOVARA migration plan

## Legacy source preservation
- Source: https://github.com/christopherofficial20-cloud/Knightbot-MD
- Destination: https://github.com/christopherofficial20-cloud/Novarabot
- The legacy source is preserved as a Git submodule at `legacy/knightbot`.
- The pinned source revision is recorded by the gitlink in the migration commit.
- The legacy repository remains unchanged.

## Inventory
The legacy repository contains 106 JavaScript command files under `commands/`, plus shared libraries, configuration, and a Baileys-based WhatsApp runtime.

## Migration rules
1. Keep the legacy repository unchanged as the recovery source.
2. Do not copy session credentials, auth-state files, API secrets, or private tokens into NOVARA.
3. Treat the submodule as a read-only migration source; adapt handlers into NOVARA's shared command contract in reviewed batches.
4. Do not load legacy command files directly until imports, permissions, dependencies, and API credentials have been audited.
5. Implement Discord-native commands separately while sharing platform-independent services.
6. Test each adapted command batch before enabling it in production.

## Target layout
- `src/platforms/whatsapp`: Baileys connection and WhatsApp command adapter.
- `src/platforms/discord`: Discord client, slash commands, and event handlers.
- `src/core`: shared command registry, permissions, configuration, logging.
- `src/services`: reusable AI, media, moderation, and utility services.
- `legacy/knightbot`: pinned source submodule containing all 106 original commands.
- `sessions/`: runtime-only credentials; excluded from Git.
- `docs/`: setup, deployment, and migration documentation.

## Deployment
Use separate Railway/Render services or separate start commands for WhatsApp and Discord. Store all tokens and session material in the host's secret/environment-variable manager. Never commit `.env` or session folders.
