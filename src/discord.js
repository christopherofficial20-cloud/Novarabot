const { Client, GatewayIntentBits, Events } = require("discord.js");
const { withSpan, SpanKind } = require("./tracing");
const { executeCommand } = require("./core/commands");

async function startDiscord() {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    console.warn("[NOVARA/Discord] DISCORD_BOT_TOKEN is missing; Discord startup skipped.");
    return null;
  }

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
  });

  client.once(Events.ClientReady, readyClient => {
    console.log(`[NOVARA/Discord] Logged in as ${readyClient.user.tag}`);
  });

  client.on(Events.MessageCreate, async message => {
    if (message.author.bot || message.webhookId) return;
    const prefix = process.env.BOT_PREFIX || "!";
    if (!message.content.startsWith(prefix)) return;
    const [name, ...args] = message.content.slice(prefix.length).trim().split(/\s+/);
    if (!name) return;
    const startedAt = Date.now();

    try {
      await withSpan(
        `discord command ${name.toLowerCase()}`,
        { root: true, kind: SpanKind.CONSUMER, attributes: { "messaging.system": "discord" } },
        async () => {
          const response = await executeCommand(name, args, { platform: "Discord", startedAt });
          if (response) await message.reply({ content: response, allowedMentions: { repliedUser: false } });
        }
      );
    } catch (error) {
      console.error(`[NOVARA/Discord] Command ${name} failed:`, error);
      await message.reply("❌ Gen yon erè pandan NOVARA t ap egzekite kòmand sa a.").catch(() => {});
    }
  });

  try {
    await client.login(token);
    return client;
  } catch (error) {
    console.error("[NOVARA/Discord] Login failed. Verify DISCORD_BOT_TOKEN and the Message Content Intent in the Developer Portal.", error.message);
    client.destroy();
    return null;
  }
}

module.exports = { startDiscord };
