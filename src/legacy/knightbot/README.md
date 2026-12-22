# Knightbot-MD compatibility archive

The 106 original command modules are copied into this directory from the pinned public source revision recorded in `manifest.json`.

**Important:** These modules are preserved as migration inputs, not auto-executed. The original bot relied on a large set of globals, `main.js`, `settings.js`, `config.js`, local data files and third-party APIs. Loading them blindly would risk leaking credentials or executing unsafe/incompatible behavior.

Migration policy:
1. Adapt each module to NOVARA's command contract in reviewed batches.
2. Move shared logic into `src/services`; keep WhatsApp-only message operations in the WhatsApp adapter.
3. Implement Discord-native equivalents where the feature makes sense.
4. Add tests and permission checks before setting a command to enabled.
5. Never copy session data, owner data, API keys or private configuration from the old repository.
