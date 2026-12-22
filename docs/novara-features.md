# NOVARA feature roadmap

## Active native commands
`.ping`, `.alive`, `.about`, `.uptime`, `.help`, `.id`, `.owner`, `.groupinfo`, `.ai`, `.features`, `.truth`, `.dare`, `.joke`, `.fact`, `.quote`, `.compliment`, `.insult`, `.eightball`, `.flirt`, `.goodnight`, `.roseday`, `.shayari`, `.stupid`, and `.wasted`.

## Feature modules
- **WhatsApp:** QR/pairing-code linking, multi-device auth state, reconnect with exponential backoff, message events.
- **Discord:** message commands, server metadata and permission context.
- **Moderation:** anti-link, anti-spam, warnings, mute/ban and group/server administration with role checks.
- **Media:** stickers, image tools, audio/video conversion and social downloads through provider adapters.
- **AI:** provider-agnostic AI adapter; keys are environment-only and feature is off until configured.
- **Automation:** scheduled tasks, welcome/goodbye, auto-read/status/typing preferences.
- **Games and social:** trivia, hangman, tic-tac-toe and community utilities.

Only native commands listed above are active. The remaining 88 imported Knightbot commands are preserved and must be adapted, tested and enabled individually.
