# Knightbot-MD command migration

The pinned source revision contains exactly 106 JavaScript command files. They have been copied into `src/legacy/knightbot/commands` and indexed in `src/legacy/knightbot/manifest.json`.

## Migration states
- `preserved`: source file is present in NOVARA.
- `awaiting-adapter-and-security-review`: default status for imported commands.
- `adapted`: rewritten to NOVARA's shared command contract.
- `tested`: unit/integration tests pass.
- `enabled`: approved for runtime use.

Imported modules are deliberately not auto-required. The old project depended on globals, settings/config files, data stores, API wrappers and a broad dependency set. Blind loading could expose credentials or break the new process.

## Batch order
1. Utilities and informational commands.
2. Games and text responses.
3. Media and social download commands, after reviewing API terms and providers.
4. Moderation and group-management commands, with strict owner/admin checks.
5. Status, automation and privacy-sensitive commands.
6. AI commands through a provider adapter with environment-based secrets.

Every migrated command must have a NOVARA context adapter, input validation, permission policy, rate limits where relevant, tests and documentation. Discord equivalents should use Discord-native APIs; WhatsApp-only operations remain WhatsApp-only.
