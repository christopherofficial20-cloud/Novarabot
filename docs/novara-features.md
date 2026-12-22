# NOVARA feature roadmap

The new architecture reserves clean modules for:
- **Core bot:** help, status, uptime, owner, IDs and shared command routing.
- **WhatsApp:** QR/pairing-code linking, multi-device auth state, reconnect with exponential backoff, message events.
- **Discord:** message commands, server metadata, permissions and future slash commands.
- **Moderation:** anti-link, anti-spam, warnings, mute/ban and group/server administration with role checks.
- **Media:** stickers, image tools, audio/video conversion and social downloads through provider adapters.
- **AI:** provider-agnostic AI adapter; keys are environment-only and feature is off until configured.
- **Automation:** scheduled tasks, welcome/goodbye, auto-read/status/typing preferences.
- **Games and social:** trivia, hangman, tic-tac-toe, jokes, quotes and community utilities.

Only the basic shared commands are active at this stage. Each legacy feature must be adapted, tested and enabled individually.
