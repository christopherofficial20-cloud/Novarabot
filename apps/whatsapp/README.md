# NOVARA WhatsApp Engine

Baileys connection engine and private authentication-control API are implemented in `src/index.ts`.

## Session storage warning
Set `WHATSAPP_SESSION_DIR` to a private persistent volume outside the public repository. The current adapter uses Baileys multi-file auth state; protect the volume with strict OS permissions, encrypted disk/backups and restricted VPS access. Do not run two workers against the same session directory. QR and pairing-code issuance are available through the private control API; message-command dispatch and an encrypted application-level auth-store provider remain pending.

Never commit auth-state files, QR codes or pairing codes.


## Private authentication control API

The WhatsApp process exposes a private Fastify control API (default bind: `127.0.0.1:3001`). All routes require `Authorization: Bearer <WHATSAPP_CONTROL_TOKEN>`; configure a random token with at least 32 bytes. Routes:

- `GET /internal/v1/whatsapp/status` — connection and registration state.
- `GET /internal/v1/whatsapp/qr` — short-lived QR data URL (45 seconds).
- `POST /internal/v1/whatsapp/pairing-code` — JSON body `{ "phoneNumber": "509XXXXXXXX" }`, country code included, digits only. Requests are rate-limited in-process.

Do not expose this port to the public internet. Put an authenticated admin gateway in front of it if remote access is required. QR data and pairing codes are credentials: never paste them into logs, GitHub, Discord public channels, or support tickets. The current auth adapter uses Baileys' multi-file state; protect the mounted session volume with encrypted storage/backups and strict filesystem permissions. The `WHATSAPP_SESSION_ENCRYPTION_KEY` variable is reserved for a future encrypted auth-store implementation; it does not currently encrypt these files.
