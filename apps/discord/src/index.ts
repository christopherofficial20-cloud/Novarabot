import "dotenv/config";
import { Client, GatewayIntentBits, Events } from "discord.js";
import pino from "pino";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });
const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
  logger.error("DISCORD_BOT_TOKEN is not configured.");
  process.exit(1);
}
const allowedIds = new Set((process.env.DISCORD_ADMIN_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean));
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, (readyClient) => {
  logger.info({ tag: readyClient.user.tag }, "NOVARA Discord Control Center online.");
});
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (!allowedIds.has(interaction.user.id)) {
    await interaction.reply({ content: "You are not authorized to use NOVARA administration commands.", ephemeral: true });
    return;
  }
  if (interaction.commandName === "bot-status") {
    await interaction.reply({ content: "NOVARA Discord is online. WhatsApp engine status integration is pending.", ephemeral: true });
  }
});
client.on(Events.Error, (error) => logger.error({ error }, "Discord client error"));
await client.login(token);
