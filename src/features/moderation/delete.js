"use strict";

const { registerCommand } = require("../../core/command-registry");

async function deleteRepliedMessage(ctx) {
  if (!ctx.repliedMessageId) return "Reponn mesaj ou vle efase a, epi voye .delete.";
  if (ctx.platform === "whatsapp") {
    if (!ctx.isGroup) return "Kòmand sa a disponib nan gwoup WhatsApp sèlman.";
    const metadata = await ctx.sock.groupMetadata(ctx.chatId);
    const botId = String(ctx.sock.user?.id || ctx.sock.user?.lid || "").split(":")[0];
    const botAdmin = (metadata.participants || []).some(member =>
      ["admin", "superadmin"].includes(member.admin) &&
      [member.id, member.jid, member.phoneNumber].some(value => String(value || "").split(":")[0] === botId)
    );
    if (!botAdmin) return "NOVARA dwe admin gwoup la pou efase mesaj lòt manm.";
    const botId = String(ctx.sock.user?.id || ctx.sock.user?.lid || "").split(":")[0];
    const targetId = String(ctx.repliedParticipant || "").split(":")[0];
    await ctx.sock.sendMessage(ctx.chatId, {
      delete: {
        remoteJid: ctx.chatId,
        id: ctx.repliedMessageId,
        fromMe: Boolean(botId && targetId && botId === targetId),
        participant: ctx.repliedParticipant || undefined
      }
    });
    return null;
  }
  if (ctx.platform === "discord") {
    if (!ctx.guild) return "Kòmand sa a bezwen yon sèvè Discord.";
    const botMember = ctx.guild.members?.me;
    if (!botMember?.permissions?.has("ManageMessages")) {
      return "NOVARA bezwen pèmisyon Manage Messages nan Discord.";
    }
    const target = await ctx.channel.messages.fetch(ctx.repliedMessageId).catch(() => null);
    if (!target) return "Mwen pa jwenn mesaj ou te reponn lan.";
    await target.delete();
    return null;
  }
  return "Platfòm sa a pa sipòte efasman mesaj.";
}

function registerDeleteCommand() {
  registerCommand({
    name: "delete",
    aliases: ["del"],
    description: "Efase mesaj ou reponn lan (mande dwa admin/moderasyon).",
    permission: "admin",
    execute: deleteRepliedMessage
  });
}

module.exports = { registerDeleteCommand, deleteRepliedMessage };
