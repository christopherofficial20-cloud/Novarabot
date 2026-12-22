const { executeCommand } = require("../../core/command-registry");

async function handleDiscordMessage(message) {
  if (message.author.bot) return;
  const prefix = process.env.BOT_PREFIX || ".";
  if (!message.content.startsWith(prefix)) return;

  const [name, ...args] = message.content.slice(prefix.length).trim().split(/\\s+/);
  if (!name) return;

  try {
    const response = await executeCommand(name, {
      platform: "discord",
      message,
      channel: message.channel,
      guild: message.guild,
      senderId: message.author.id,
      args,
      text: args.join(" ")
    });
    if (response) await message.reply(response);
  } catch (error) {
    console.error("[NOVARA/Discord] Command failed:", name, error);
    await message.reply("NOVARA could not complete that command.");
  }
}

module.exports = { handleDiscordMessage };
