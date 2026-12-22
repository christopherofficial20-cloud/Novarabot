# NOVARA feature roadmap

## Active native commands
Core: `.ping`, `.alive`, `.about`, `.uptime`, `.help`, `.id`, `.owner`, `.groupinfo`, `.ai`, `.chatbot`, `.features`.
Community: `.truth`, `.dare`, `.joke`, `.fact`, `.quote`, `.compliment`, `.insult`, `.eightball`, `.flirt`, `.goodnight`, `.roseday`, `.shayari`, `.stupid`, `.wasted`.
Moderation: `.kick`, `.promote`, `.demote`, `.mute`, `.unmute`, `.resetlink`, `.tagall`, `.hidetag`, `.warn`, `.warnings`, `.groupstatus`.
Utility/games: `.weather`, `.anime`, `.translate`, `.trivia`, `.hangman`, `.tictactoe`.

## Feature modules
- WhatsApp: QR/pairing, multi-device sessions and reconnect.
- Discord: message commands and server permission context.
- Moderation: group membership controls, warnings and announcement controls.
- AI: OpenAI-compatible provider adapter; disabled until configured.
- Games: trivia, hangman and tic-tac-toe.
- Utility: weather via Open-Meteo, anime lookup via Jikan, translation via configured LibreTranslate endpoint.
- Media and automation: remaining migration work; provider credentials must remain server-side.
