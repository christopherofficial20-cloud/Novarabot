# NOVARA

**NOVARA is a multi-platform automation bot built around its own runtime, command system, and administration tools.** It connects WhatsApp and Discord workflows in one project, with a focus on group management, media utilities, support operations, and safe automation.

## What NOVARA does

### WhatsApp automation
- Multi-device WhatsApp connection.
- Command handling through NOVARA's command registry.
- Owner-only controls and per-session settings.
- Group information, member activity, welcome and goodbye messages.
- Admin tools for group moderation and announcements.
- Message, call, status, and profile utilities where supported by WhatsApp and the connected runtime.

### Group moderation and administration
- Link, prohibited-word, mass-tag, and bot-pattern protections.
- Warning records and command access restrictions.
- Group mute/unmute and invite-link reset tools.
- Admin and staff listings, group information, and member activity summaries.
- Permission checks that respect the roles of the requester and the bot.

### Media and social utilities
- Sticker creation, conversion, cropping, and pack metadata tools.
- Public-media routing for supported TikTok, Instagram, and Facebook URLs.
- Image, text-image, and media utility command entry points.
- Music search with official short previews where supported.
- Provider-backed features remain unavailable until their service is configured and verified.

### AI, information, and entertainment
- Configurable AI chat adapter.
- Weather and anime lookup.
- Translation adapter.
- Trivia and lightweight chat games.
- Public news headlines and read-only information commands.

### Discord support center
- Discord bot with slash-command support.
- Private support tickets.
- Staff ticket assignment/claiming.
- Ticket close and archive workflow.
- Separate WhatsApp and Discord runtime configuration.

## Command catalog

NOVARA includes command families for:
- **Administration:** settings, status, ping, pairing guidance, owner controls.
- **Moderation:** antilink, antibadword, antitag, antibot, warn/warnings, ban/unban, mute/unmute.
- **Group tools:** welcome/goodbye, groupinfo, groupstatus, staff/admins, tag/tagall, hidetag, resetlink.
- **Media and stickers:** sticker, take, simage, setpp, textmaker, image and video command entry points.
- **Social platforms:** supported public TikTok, Instagram, and Facebook media workflows.
- **AI and utilities:** ai/gpt, chatbot, weather/meteo, anime, translate, trivia, games, news.
- **Privacy and account safety:** session-preserving controls and privacy-safe handling of View Once content.

A command being registered does not automatically mean its external provider is live. Some commands intentionally return a safe unavailable response until a verified provider, API key, or permission store is configured. See [the feature and command status guide](docs/FEATURES.md).

## Architecture

- `src/core`: command registry, shared configuration, and core runtime logic.
- `src/platforms/whatsapp`: WhatsApp connection and platform adapter.
- `src/platforms/discord`: Discord client, slash commands, and event handlers.
- `src/services`: reusable application services.
- `src/features`: NOVARA feature handlers.
- `data/` or `NOVARA_DATA_DIR`: application-owned persistent data.
- WhatsApp session credentials are runtime-only and must never be committed.

NOVARA's active command system uses its own registration and platform adapters. Historical source material, where retained for engineering reference, is isolated and is not loaded as the active command runtime. See the repository's technical notes for implementation and source-history details.

## Setup

- Node.js 22.15 or newer.
- Install dependencies: `npm install`.
- Copy `.env.example` to `.env` and configure only the services you intend to use.
- Start: `npm start`.
- Validate: `npm run check` and `npm test`.

## Discord support setup

1. Create a role for your support team in your Discord server.
2. Invite NOVARA with the `bot` and `applications.commands` scopes.
3. Grant the permissions needed to view/send messages and manage support tickets.
4. Configure `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`, and `DISCORD_GUILD_ID` in your hosting provider's secret manager.
5. Set `SUPPORT_STAFF_ROLE_ID`; optionally set `SUPPORT_CATEGORY_ID`.
6. Start the Discord worker and use `/support` to open a private ticket.

Closed tickets remain archived for staff review, while the requester loses access.

## Deployment and security

- Use separate Railway or Render services when possible: `PLATFORMS=whatsapp` and `PLATFORMS=discord`.
- Keep tokens, API keys, and credentials in hosting environment variables or a secret manager.
- Use persistent storage for WhatsApp sessions and NOVARA-owned application data.
- Never commit `.env`, WhatsApp authentication/session files, Discord tokens, or provider API keys.
- Do not enable provider-dependent commands until the provider, permissions, and security controls have been verified.

## Project identity

NOVARA is the product name and the active bot identity. Its command registry, runtime configuration, platform adapters, and administration workflows are maintained in this repository.
