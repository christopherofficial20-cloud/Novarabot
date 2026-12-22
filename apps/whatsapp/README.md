# NOVARA WhatsApp Engine

Initial Baileys connection lifecycle scaffold is in `src/index.ts`.

## Session storage warning
Set `WHATSAPP_SESSION_DIR` to a private persistent volume outside the public repository. The current adapter uses Baileys multi-file auth state; protect the volume with strict OS permissions, encrypted disk/backups and restricted VPS access. Do not run two workers against the same session directory. QR delivery, pairing-code flow, encrypted session provider, command dispatch and health integration are still pending.

Never commit auth-state files, QR codes or pairing codes.
