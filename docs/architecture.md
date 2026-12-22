# NOVARA architecture

## Runtime layers
- **Core:** command registry, permissions, configuration contracts and shared services.
- **Platforms:** Baileys WhatsApp client and discord.js client; each converts native messages into a shared command context.
- **Features:** NOVARA-native commands and future feature modules (AI, media, moderation, games, automation and social tools).
- **Legacy:** original Knightbot-MD command sources, isolated from the runtime until individually adapted.

## Runtime flow
1. A platform receives a message.
2. Its adapter extracts command name, arguments, sender, chat and platform metadata.
3. The shared registry resolves the command.
4. Permission checks and the command execute against the platform context.
5. The platform adapter sends the response.

## Deployment topology
Prefer two services from the same repository:
- WhatsApp worker: `PLATFORMS=whatsapp`, persistent volume mounted for `sessions/whatsapp`.
- Discord worker: `PLATFORMS=discord`, no WhatsApp session volume required.

This isolates restarts and resource use while keeping one codebase.
