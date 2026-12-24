# NOVARA — Features and command status

This guide describes capabilities implemented in the NOVARA application. A registered command or adapter is not proof that a third-party provider is configured, reachable, or enabled in production.

## WhatsApp platform
- Multi-device connection through the WhatsApp platform adapter.
- Per-session configuration for supported owner controls.
- Shared command registry with permission-aware handlers.
- Persistent application data stored in the configured NOVARA data directory.
- Session/authentication data is kept separate from ordinary feature operations.

## Discord platform
- Discord bot runtime and slash-command support.
- Private support ticket creation.
- Staff claim/assignment and ticket close/archive workflow.
- Independent platform configuration from the WhatsApp worker.

## Group administration and moderation
- Link protection, prohibited-word filtering, mass-tag protection, and bot-pattern warnings.
- Welcome and goodbye messages.
- Group mute/unmute and invite-link reset.
- Warning records and per-group command restrictions.
- Group details, administrator lists, member activity summaries, and controlled announcements.
- Moderation actions are permission-gated and depend on the bot having the required group/server permissions.

## Media, social, and stickers
- Sticker conversion, crop, metadata rewrite, and image-to-sticker workflows.
- Public media routing for supported TikTok, Instagram, and Facebook links.
- Image generation/editing, background removal, enhancement, screenshot, text-to-speech, and other provider-backed command entry points are unavailable until a verified provider is configured.
- Music search uses official short previews where available; it does not promise full-track downloads.
- Unsupported hosts and unverified provider responses are rejected.

## AI, information, and games
- Configurable OpenAI-compatible chat-completions adapter.
- Weather lookup through Open-Meteo.
- Anime search through Jikan.
- Translation through a configured LibreTranslate-compatible endpoint.
- Trivia, hangman, and tic-tac-toe style lightweight games.
- Public news headline lookup and read-only information helpers.
- External API availability and rate limits depend on the configured provider.

## Privacy and safety behavior
- Session clearing commands do not delete or reset WhatsApp authentication/session data.
- Temporary-file cleanup is limited to a dedicated NOVARA-owned temporary directory when configured.
- View Once commands provide privacy guidance and do not bypass, save, or republish protected media.
- Provider-dependent commands fail closed when configuration or authorization is missing.
- Secrets are read from server-side environment variables and are never displayed by settings commands.

## Current limitations
- Some external services require API credentials or a verified provider endpoint.
- AI and translation are unavailable until configured.
- Certain image, audio, screenshot, and social commands intentionally remain unavailable until a secure provider is configured.
- Discord member listings depend on enabled intents and available member cache.
- Some lightweight game state is process-local and does not synchronize between multiple running instances.
- WhatsApp actions depend on current Baileys/WhatsApp capabilities and the bot's group permissions.

## Local validation

Run:
```sh
npm run check
npm test
```

Review `README.md` for installation and deployment instructions.
