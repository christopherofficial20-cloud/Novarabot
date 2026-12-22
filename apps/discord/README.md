# NOVARA Discord Control Center

Discord.js control plane implementation is pending. Planned commands: `/bot-status`, `/bot-start`, `/bot-stop`, `/bot-restart`, `/bot-logs`, `/bot-qr`, `/bot-pair`, `/bot-backup`.

Every privileged action must enforce an explicit Discord user/role allowlist, write an audit event, and call the NOVARA API over authenticated channels. Never expose QR codes, pairing codes, session data, or secrets to public channels.
