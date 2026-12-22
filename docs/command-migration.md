# NOVARA command migration

## Shared command contract
New cross-platform commands are registered in `src/core/command-registry.js`. A command receives a context object and returns a text response or performs a platform-specific action through the context.

## Current shared commands
- `.ping` / `.p`
- `.alive` / `.bot`
- `.help` / `.menu`

These commands are available to both WhatsApp and Discord through separate adapters.

## Legacy Knightbot-MD commands
The 106 original JavaScript command files are preserved in the pinned `legacy/knightbot` submodule. They are not dynamically loaded yet. Each command must be reviewed for:
- module imports and package dependencies;
- owner/admin authorization;
- API keys or embedded credentials;
- file-system paths and session handling;
- Baileys-specific message assumptions;
- compatibility with the current WhatsApp and Discord command contexts.

Migrate commands in tested batches. WhatsApp-only features should remain behind the WhatsApp adapter; Discord equivalents should be implemented natively where appropriate.
