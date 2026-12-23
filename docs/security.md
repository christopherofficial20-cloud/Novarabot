# Security rules

- Never commit `.env`, session/auth directories, tokens, API keys or owner data.
- Rotate any credentials previously committed to the public Knightbot-MD repository.
- Treat imported legacy modules as untrusted until reviewed.
- Require owner/admin checks for destructive actions, moderation and configuration changes.
- Validate URLs, file paths and user-supplied arguments.
- Add provider API keys only through Railway/Render environment variables.
- Keep WhatsApp auth state on a persistent private volume with restricted access.
- Do not enable commands that delete chats, reset sessions, modify group membership or collect message content without explicit permission checks and tests.
