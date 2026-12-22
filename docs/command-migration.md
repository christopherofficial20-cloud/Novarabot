# Knightbot-MD command migration

The pinned source revision contains exactly 106 JavaScript command files. All 106 source files are copied into \`src/legacy/knightbot/commands\` and indexed in \`src/legacy/knightbot/manifest.json\`.

## Current status
- **106/106 preserved** in NOVARA.
- **29/106 native equivalents implemented:** the 18 core/community commands plus 11 moderation and group-management commands.
- **77/106 remain to be adapted and reviewed.**
- Every original legacy module remains disabled and is not auto-required or executed. Native equivalents live in \`src/features\`.

## Moderation batch
The native moderation module implements \`.kick\`, \`.promote\`, \`.demote\`, \`.mute\`, \`.unmute\`, \`.resetlink\`, \`.tagall\` (aliases \`.tag\` and \`.mention\`), \`.hidetag\`, \`.warn\`, \`.warnings\`, and \`.groupstatus\`.
- Group-management actions require administrator permission.
- WhatsApp group actions verify the bot is a group administrator before changing membership or group settings.
- Member action batches are capped at 10; mass mentions are capped to avoid unbounded output.
- Warnings are stored in a local JSON file under \`NOVARA_DATA_DIR\` (or \`./data\`) using atomic replacement.
- WhatsApp-only group controls are explicitly platform-restricted; Discord uses native member APIs only where supported.

## Why legacy files are isolated
The old project relies on globals, \`main.js\`, \`settings.js\`, \`config.js\`, helper libraries, local data stores and external API wrappers. Loading them blindly could expose credentials or break the new process. The original public repository also contained hard-coded API credentials in its config file; that file was deliberately not copied. Rotate any credentials that were active.

## Migration states
- \`reimplemented-native-basic\`: a minimal NOVARA-native equivalent exists; legacy source remains quarantined.
- \`adapted-native\`: a NOVARA-native implementation exists with platform context and permission checks; further integration tests may still be required.
- \`awaiting-adapter-and-security-review\`: preserved source only; not active.
- Future state: \`tested\`, then \`enabled\`.

Every migrated command must have a NOVARA context adapter, input validation, permission policy, rate limits where relevant, tests and documentation. Discord equivalents should use Discord-native APIs; WhatsApp-only operations remain WhatsApp-only.
