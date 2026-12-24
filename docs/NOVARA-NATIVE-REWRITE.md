# NOVARA native command rewrite

## Objective

Make NOVARA's active command implementations independently maintained NOVARA code. Do not load historical command modules at runtime. Do not describe the application as a merge or present another bot as NOVARA's identity.

## Non-negotiable safeguards

- Preserve the existing WhatsApp authentication/session directories and their contents.
- Do not run database migrations or change Neon/Railway production configuration as part of command rewrites.
- Do not expose or rotate secrets.
- Keep changes on feature branches and open reviewable pull requests.
- Do not delete historical source, source notices, or required license attribution until the repository's applicable license and provenance have been reviewed. Reimplementation does not waive third-party license obligations.
- A command is complete only when its NOVARA implementation is registered, behavior is documented, tests cover normal and failure paths, and no runtime import reaches historical source.

## Baseline verified on 2026-12-24

- The active runtime registers handlers from `src/features/**` and `src/core/register-commands.js`.
- The 106-entry historical command inventory is recorded in `src/legacy/knightbot/manifest.json`.
- Historical modules are under `src/legacy/knightbot/commands`; the migration guide says they are quarantined and not auto-loaded.
- The public README and feature guide describe NOVARA as the product and distinguish command registration from live external-provider availability.
- The repository root did not return a `LICENSE` file through GitHub's contents API during this audit. This is not proof that no license obligations exist; inspect repository history, imported source headers, package metadata, and upstream license before removing provenance material.

## Rewrite gates

For every inventory entry:

1. Trace its current NOVARA handler and every runtime import.
2. Specify the user-visible behavior, platform support, permissions, data touched, and external dependencies.
3. Implement behavior in NOVARA-owned modules; do not copy an old handler wholesale.
4. Add unit/integration tests for success, invalid input, unavailable provider, permission denial, and session/data isolation as applicable.
5. Run `npm run check` and `npm test`.
6. Update the command inventory with evidence-backed status: `native-tested`, `provider-dependent-tested`, or `safe-unavailable`.
7. Confirm no active runtime import or dynamic loader references `src/legacy/**`.
8. Only after all 106 entries pass the gates, assess whether historical files can be removed while retaining required notices and license compliance.

## Execution batches

Work in small reviewable batches grouped by behavior and risk: informational/community commands; games; group administration; moderation; media/stickers; external-provider commands; owner/session controls. Never combine session/authentication changes with feature rewrites.

## Completion criteria

- 106/106 commands have independently maintained NOVARA implementations or explicitly documented safe-unavailable behavior.
- Every command has tests and an accurate status in the inventory.
- No runtime dependency on historical command modules.
- License/provenance obligations are satisfied and documented.
- Full test suite passes on the final branch.
- Production deployment and database migration remain separate, explicitly authorized operations.
