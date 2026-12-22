# NOVARA Command System

The command registry is platform-neutral. WhatsApp and Discord adapters translate their
native events into `CommandContext` and invoke the same registry.

Legacy migration policy:
- Keep the complete inventory in `legacy-inventory.json`.
- Port commands one at a time; do not copy the old monolithic handlers wholesale.
- Validate permissions, input, rate limits and external API responses.
- Mark a command supported only after automated tests and a platform smoke test pass.
- High-risk actions (ban, kick, delete, session reset, owner/admin changes) require
  explicit authorization and audit logging.
