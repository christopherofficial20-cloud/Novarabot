"use strict";
const { executeCommand } = require("../../core/command-registry");
const { isOwner, isPlatformAdmin } = require("../../core/permissions");
async function handleDiscordMessage(message) {
  if (!message || message.author?.bot) return;
  const body = String(message.content || "").trim(), prefix = process.env.BOT_PREFIX || ".";
  if (!body.startsWith(prefix)) return;
  const [name, ...args] = body.slice(prefix.length).trim().split(/\s+/); if (!name) return;
  const context = { platform:"discord", message, channel:message.channel, guild:message.guild, member:message.member,
    senderId:message.author.id, args, text:args.join(" "), repliedMessageId:message.reference?.messageId || null, isGroup:Boolean(message.guild),
    mentionedJids:[...message.mentions.users.keys()], repliedParticipant:null, isOwner:false, isAdmin:false };
  if (message.reference?.messageId) {
    const referenced = await message.channel.messages.fetch(message.reference.messageId).catch(() => null);
    if (referenced) context.repliedParticipant = referenced.author.id;
  }
  context.isOwner = isOwner(context);
  context.isAdmin = await isPlatformAdmin(context);
  try {
    const response = await executeCommand(name, context);
    if (response) await message.reply(String(response));
  } catch (error) {
    console.error("[NOVARA/Discord] command error", name, error?.message || error);
    await message.reply(error?.message || "NOVARA could not complete that command.");
  }
}
module.exports = { handleDiscordMessage };
