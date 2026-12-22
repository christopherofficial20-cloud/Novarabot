"use strict";
const { executeCommand } = require("../../core/command-registry");
const { isOwner, isPlatformAdmin } = require("../../core/permissions");

async function handleDiscordMessage(message) {
  if (!message || message.author?.bot) return;
  const body = String(message.content || "").trim();
  const prefix = process.env.BOT_PREFIX || ".";
  if (!body.startsWith(prefix)) return;
  const [name, ...args] = body.slice(prefix.length).trim().split(/\s+/);
  if (!name) return;
  const context = { platform:"discord", message, channel:message.channel, guild:message.guild,
    member:message.member, senderId:message.author.id, args, text:args.join(" "),
    isGroup:Boolean(message.guild), authorized:true };
  context.isOwner = isOwner(context);
  context.isAdmin = await isPlatformAdmin(context);
  try {
    const response = await executeCommand(name, context);
    if (response) await message.reply(String(response));
  } catch (error) {
    console.error("[NOVARA/Discord] command error", name, error?.message || error);
    await message.reply("NOVARA could not complete that command.");
  }
}
module.exports = { handleDiscordMessage };
