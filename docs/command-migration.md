# NOVARA command migration

## Imported catalog
All 106 Knightbot-MD command source files are preserved under `src/legacy/knightbot/commands`. Legacy files remain quarantined and are never auto-loaded.

## Current migration count
- 106/106 source files preserved.
- 106/106 legacy command names now have NOVARA-native command handlers tracked in the migration inventory.
- No legacy command source file is loaded directly; all legacy code remains quarantined.
- Some handlers intentionally return a safe unavailable response until a verified provider or permission store is configured. A registered handler does not mean every external service is live or production-enabled.

## Remaining command adapters completed

The remaining 22 command names now have explicit NOVARA-native handlers or privacy-preserving safe fallbacks:

- `.autostatus`: owner-controlled per-session status read toggle; disabled by default.
- `.clearsession`: deliberately refuses to delete or reset WhatsApp sessions/auth data.
- `.cleartmp`: no-op until a dedicated app-owned temporary directory exists; deletes nothing.
- `.igs`: converts public Instagram photos to bounded WhatsApp WebP stickers through the configured Cobalt adapter.
- `.imagine`, `.remini`, `.removebg`: fail closed until verified image providers are configured.
- `.misc`: read-only NOVARA help.
- `.pair`: directs the owner to the private dashboard pairing flow; does not create codes or alter existing sessions.
- `.pmblocker`: per-session owner-controlled private-message blocker with rate-limited notices; disabled by default.
- `.song`: alias of `.play`; sends only an official Deezer 30-second preview.
- `.sora`, `.spotify`, `.tts`, `.stickertelegram`: fail closed until verified integrations are configured.
- `.ss`: screenshot remains disabled until a provider with SSRF protections is configured.
- `.sudo`: owner-only status; privilege grants remain disabled until an auditable permission store exists.
- `.twitter`: accepts only exact X/Twitter HTTPS hosts and remains disabled without a verified provider.
- `.update`: owner-only, read-only news and information helper.
- `.video`: routes only supported public TikTok, Instagram and Facebook links through existing validated adapters.
- `.viewonce` / `.vv2`: privacy information only; never bypass, save or republish View Once content.

## Native AI, games and utility batch
- `.ai` / `.gpt` and `.chatbot`: OpenAI-compatible chat completions adapter. Requires `FEATURE_AI=true`, `AI_API_URL` (full chat-completions endpoint), `AI_API_KEY`, and `AI_MODEL`. Secrets belong in hosting environment variables, never source control.
- `.weather` / `.meteo`: current weather through Open-Meteo geocoding and forecast endpoints.
- `.anime`: anime title search through Jikan API.
- `.translate` / `.tr`: LibreTranslate-compatible endpoint configured with `TRANSLATE_API_URL`; optional `TRANSLATE_API_KEY`.
- `.trivia` / `.quiz`, `.hangman`, `.tictactoe` / `.ttt`: local lightweight games. Game state is process-memory only and resets on restart.
- `.gif`: GIPHY search. Requires `GIPHY_API_KEY` in hosting environment variables; media links are restricted to GIPHY HTTPS hosts.
- `.meme`: retrieves a meme from a public provider, rejects NSFW/spoiler results, and only sends media from an allowlisted HTTPS host.

## Native moderation batch
- `.antibot on|off|get`: per-group WhatsApp detection of message IDs matching common Baileys bot fingerprints. Disabled by default; requires NOVARA to be a group admin. Because message-ID patterns are heuristic and can produce false positives, NOVARA only posts a warning; it never deletes messages or kicks members.
- `.delete` / `.del`: deletes the message being replied to. WhatsApp requires NOVARA to be a group admin; Discord requires the bot to have Manage Messages. It does not bulk-delete messages.
- `.antilink on|off|get`: persistent per-group WhatsApp link protection. Non-admin link messages are deleted only when NOVARA is a group admin; group admins and NOVARA are exempt. The protection is disabled by default.
- `.antibadword on|off|add <word>|remove <word>|list`: per-group prohibited-word list. Admins manage up to 100 terms; matching non-admin messages are deleted only when NOVARA is a group admin. Disabled by default.
- `.antitag on|off|get`: per-group protection against mass tagging. Deletes a message that tags at least half the group (minimum three) or ten unique numeric mentions; admins are exempt. Requires NOVARA to be a group admin and is disabled by default. It never kicks or bans members.
- `.tag` / `.tagall`: admin-only group announcement that mentions up to 100 WhatsApp participants. It sends a text announcement and does not download or resend arbitrary quoted media.
- `.hidetag`: WhatsApp-only admin command that sends a text message mentioning up to 100 non-admin group members. NOVARA must also be a group admin. It does not resend quoted media; Discord is not supported for this command.
- `.welcome on|off|get|set <message>|reset`: persistent per-group WhatsApp welcome message. Supports `{user}`, `{group}`, and `{description}` placeholders; disabled by default.
- `.goodbye on|off|get|set <message>|reset`: persistent per-group WhatsApp departure message. Supports `{user}` and `{group}` placeholders; disabled by default.
- `.topmembers`: shows the five most active members in the current WhatsApp group. NOVARA counts incoming group messages from the moment the feature is deployed; counts are stored in `data/message-counts.json` or `NOVARA_DATA_DIR`.
- `.staff` / `.admins` / `.adminlist`: lists WhatsApp group administrators or Discord server administrators. Discord results use the members currently cached by the bot; list completeness depends on the Server Members intent and available cache.
- `.groupinfo` / `.infogroup`: displays the group name, member count, admin count, description, owner, and ID on WhatsApp; on Discord it displays the server name, member count, owner, creation date, description, and ID. It is read-only and requires no admin permission.
- `.setgname <name>`, `.setgdesc <description>`, and `.setgpp`: update a WhatsApp group subject, description, or photo by replying to an image/sticker. The sender and NOVARA must both be group admins; photo downloads are limited to 8 MiB, normalized to JPEG, and temporary files are removed after the update.

## Native social media batch
- `.facebook`: downloads public Facebook media through a configured Cobalt API endpoint. Accepts HTTPS Facebook links only and validates returned HTTPS media URLs. Requires `COBALT_API_URL`; optional `COBALT_API_KEY`.
- `.instagram`: downloads public Instagram media through the same configured Cobalt API endpoint. Accepts HTTPS Instagram links only and validates returned HTTPS media URLs. Requires `COBALT_API_URL`; optional `COBALT_API_KEY`.
- `.tiktok` / `.tt`: downloads public TikTok videos through TikWM. Accepts HTTPS TikTok links only and restricts returned media URLs to TikWM/TikTok hosts. Provider availability and rate limits may vary.

## Native media and news batch
- `.news [keyword]`: reads up to five international headlines from BBC World RSS. Output is text-only, links are restricted to BBC HTTPS hosts, and no API key is required.

## Native call and deletion alerts
- `.anticall on|off|status`: owner-only incoming WhatsApp call rejection, configured independently per WhatsApp session and disabled by default. Uses Baileys `rejectCall`; if the socket does not support it, calls are not rejected.
- `.antidelete on|off|status`: owner-only alert when WhatsApp reports a message revocation. Configured independently per session and disabled by default. Sends metadata to the owner only; it does not retrieve, store, or republish deleted message content.

## Native utility batch
- `.autoread on|off|get`: owner-only global WhatsApp read-receipt control. Disabled by default; marks incoming messages as read when enabled.
- `.autotyping on|off|get`: owner-only WhatsApp composing-presence indicator. Disabled by default; briefly shows NOVARA as typing when incoming messages arrive.
- `.settings`: owner-only, read-only summary of configured features; hides API secrets and shows per-group moderation/welcome toggles when used in a group.
- `.ping` / `.alive`: reports NOVARA response timing when the incoming message timestamp is available, plus process uptime and app version; no external API or secret is required.
- `.emojimix 😎+🥰`: finds a transparent WebP emoji sticker through Tenor API v2. Requires `TENOR_API_KEY` in Railway/Render; no FFmpeg or embedded legacy key.
- `.savestatus` / `.save-status`: owner-only, manual WhatsApp status saving. Reply directly to an incoming status and send `.savestatus`; supported content is text, image, video, and audio. It forwards only to the owner's private chat, keeps a short in-memory cache for status media, and has no automatic-save mode.

## Additional native moderation commands
- `.ban` / `.unban`: group admins can block or restore a member's ability to use NOVARA commands in that WhatsApp group. This does not remove the member from the group; state is stored in the persistent data directory.
- `.mute` / `.unmute`: switch a WhatsApp group between admin-only and all-members-can-send modes. Requires the requesting sender and NOVARA to be group admins.
- `.resetlink`: revoke the current WhatsApp group invite link and return the replacement. Requires the requesting sender and NOVARA to be group admins.
- `.warn` / `.warnings`: record and inspect a member's warning count in the current group/server. Admin-only; records are stored in the persistent data directory.
- `.groupstatus`: show WhatsApp group subject, member count and description. Requires NOVARA to be a group admin.

## Startup registration
All native command modules are registered from one entry point, `src/core/register-commands.js`. Duplicate `owner` and `joke` definitions were removed so startup does not fail on duplicate command names.

## Security and operational notes
- External HTTP calls have timeouts and use server-side configuration.
- Antilink, antibadword, and antitag require NOVARA to be a WhatsApp group admin; if it lacks admin rights, they leave messages untouched. All are disabled by default. Antitag only deletes mass-tag messages; it does not remove members.
- Welcome and goodbye messages are disabled by default and stored per group in the persistent data directory.
- Topmembers stores per-group participant message counts; it does not backfill historical activity.
- Group subject, description, and photo changes are WhatsApp-only and require both the requesting group admin and NOVARA to have admin status.
- Auto-read and auto-typing are owner-only and disabled by default.
- Do not expose API keys in command text, logs, GitHub, or client code.
- Weather/anime/meme use public endpoints; rate limits and availability are controlled by those providers. GIF search requires a GIPHY key.
- Translation and AI remain unavailable until an operator configures a compatible provider.
- The games in this batch are process-local; multi-instance shared game state is not yet implemented.
- `.autolike status on|off`, `.autolike message on|off`, `.autolike all on|off`: owner-only WhatsApp automatic 🔥 reactions. Status reactions apply to incoming WhatsApp status updates; message reactions apply to incoming private chats only (not groups). Both are disabled by default, independently configurable, and use a fixed fire emoji. Recent duplicate events are suppressed in process memory.
- Manual `.savestatus` requires the bot to have received the status while online for the best chance of saving media. Its cache is memory-only and clears when the process restarts.


## Native sticker and profile utilities
- `.take [pack name]`: WhatsApp-only. Reply to a sticker to rewrite it as WebP with NOVARA pack metadata. Input is capped at 8 MiB, output at 2 MiB, and image decoding is pixel-limited. Does not alter the original message.
- `.setpp`: WhatsApp owner-only profile-picture update. Reply to an image or sticker; NOVARA normalizes it to a bounded 640×640 JPEG in memory and updates only the connected bot account. No temporary files are written.
