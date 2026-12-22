# Knightbot-MD command migration

The pinned source revision contains exactly 106 JavaScript command files. All 106 source files are copied into `src/legacy/knightbot/commands` and indexed in `src/legacy/knightbot/manifest.json`.

## Current status
- **106/106 preserved** in NOVARA.
- **18/106 NOVARA-native equivalents active:** `.ping`, `.alive`, `.help`, `.groupinfo`, `.dare`, `.truth`, `.joke`, `.fact`, `.quote`, `.compliment`, `.insult`, `.eightball`, `.flirt`, `.goodnight`, `.roseday`, `.shayari`, `.stupid`, and `.wasted`.
- **88/106 awaiting adaptation and security review.**
- Every original legacy module remains disabled and is not auto-required or executed. Native equivalents live in `src/features`.

## Why legacy files are isolated
The old project relies on globals, `main.js`, `settings.js`, `config.js`, helper libraries, local data stores and external API wrappers. Loading them blindly could expose credentials or break the new process. The original public repository also contained hard-coded API credentials in its config file; that file was deliberately not copied. Rotate any credentials that were active.

## Migration states
- `reimplemented-native-basic`: a minimal NOVARA-native equivalent exists; legacy source remains quarantined.
- `awaiting-adapter-and-security-review`: preserved source only; not active.
- Future states: `adapted`, `tested`, then `enabled`.

Every migrated command must have a NOVARA context adapter, input validation, permission policy, rate limits where relevant, tests and documentation. Discord equivalents should use Discord-native APIs; WhatsApp-only operations remain WhatsApp-only.
