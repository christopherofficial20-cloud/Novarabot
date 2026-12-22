# NOVARA WhatsApp Engine

Baileys adapter implementation is pending. The engine must isolate each WhatsApp account/session, persist credentials only through encrypted storage, and prevent concurrent ownership of the same session. Never commit auth-state files or QR/pairing secrets.

Planned: QR login, pairing-code login, multi-device lifecycle, reconnect with backoff, event routing, command dispatch and health reporting.
