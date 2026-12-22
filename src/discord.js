const { Client, GatewayIntentBits, Events } = require("discord.js");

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
    const prefix = process.env.BOT_PREFIX || "!";
    if (!message.content.startsWith(prefix)) return;
    const [command] = message.content.slice(prefix.length).trim().split(/\s+/);
    if (command?.toLowerCase() === "ping") {
      await message.reply("Pong! NOVARA is online.");
    }
    // More Discord commands and shared command services will be added here.
  });

  await client.login(token);
  return client;
}

module.exports = { startDiscord };
