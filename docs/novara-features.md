# NOVARA feature roadmap

## Active native commands
Core/community: \`.ping\`, \`.alive\`, \`.about\`, \`.uptime\`, \`.help\`, \`.id\`, \`.owner\`, \`.groupinfo\`, \`.ai\`, \`.features\`, \`.truth\`, \`.dare\`, \`.joke\`, \`.fact\`, \`.quote\`, \`.compliment\`, \`.insult\`, \`.eightball\`, \`.flirt\`, \`.goodnight\`, \`.roseday\`, \`.shayari\`, \`.stupid\`, \`.wasted\`.

Moderation: \`.kick\`, \`.promote\`, \`.demote\`, \`.mute\`, \`.unmute\`, \`.resetlink\`, \`.tagall\` (\`.tag\`, \`.mention\`), \`.hidetag\`, \`.warn\`, \`.warnings\`, \`.groupstatus\`.

## Feature modules
- **WhatsApp:** QR/pairing-code linking, multi-device auth state, reconnect with exponential backoff, message events.
- **Discord:** message commands, server metadata and permission context.
- **Moderation:** native group membership controls, warnings and announcement controls with administrator checks.
- **Media:** stickers, image tools, audio/video conversion and social downloads through provider adapters.
- **AI:** provider-agnostic AI adapter; keys are environment-only and feature is off until configured.
- **Automation:** scheduled tasks, welcome/goodbye, auto-read/status/typing preferences.
- **Games and social:** trivia, hangman, tic-tac-toe and community utilities.

The original 106 commands are preserved. Native implementations are tracked individually in the manifest; commands that depend on external services or risky platform actions remain inactive until their adapters and tests are complete.
