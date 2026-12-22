# NOVARA

Unified WhatsApp and Discord automation platform.

## Current foundation
- WhatsApp Multi-Device connection via Baileys
- Discord bot connection via discord.js
- Independent platform start commands
- Environment-based secrets (no credentials committed)
- Legacy migration plan for all 106 Knightbot-MD command files

## Setup
1. Use Node.js 22.15 or newer.
2. Copy `.env.example` to `.env`.
3. Fill in the platform credentials you intend to use.
4. Run `npm install`.
5. Run `npm start` for both enabled platforms, or `npm run start:whatsapp` / `npm run start:discord`.

## Security
Never commit `.env`, WhatsApp sessions, Discord tokens, or provider API keys. Store production secrets in Railway/Render environment variables.

## Migration
See [docs/migration-plan.md](docs/migration-plan.md). The original Knightbot-MD repository remains unchanged as the recovery source.
