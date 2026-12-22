const { Client, GatewayIntentBits, Events } = require("discord.js");
const { handleDiscordMessage } = require("./platforms/discord/command-handler");

async function startDiscord() {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    console.warn("[NOVARA/Discord] DISCORD_BOT_TOKEN is missing; Discord startup skipped.");
    return null;
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent
    ]
  });

  client.once(Events.ClientReady, readyClient => {
    console.log(`[NOVARA/Discord] Logged in as ${readyClient.user.tag}`);
  });

  client.on(Events.MessageCreate, async message => {
    if (message.author.bot) return;
    await handleDiscordMessage(message);
  });

  await client.login(token);
  return client;
}

module.exports = { startDiscord };
