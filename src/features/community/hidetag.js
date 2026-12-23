"use strict";

const { registerCommand } = require("../../core/command-registry");

function normalizeJid(value) {
  return String(value || "").split("@")[0].split(":")[0];
}

function registerHidetagCommand() {
  registerCommand({
    name: "hidetag",
    description: "Voye yon mesaj ki mansyone manm ki pa admin nan gwoup WhatsApp la.",
    platforms: ["whatsapp"],
    execute: async ctx => {
      if (ctx.platform !== "whatsapp" || !ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us") || !ctx.sock) {
        return "⛔ Kòmand .hidetag la disponib sèlman nan gwoup WhatsApp.";
      }
      if (!ctx.isAdmin) return "⛔ Se sèlman admin gwoup la ki ka itilize .hidetag.";
      let metadata;
      try {
        metadata = await ctx.sock.groupMetadata(ctx.chatId);
      } catch {
        return "❌ NOVARA pa rive jwenn lis manm gwoup la. Eseye ankò.";
      }
      const participants = Array.isArray(metadata?.participants) ? metadata.participants : [];
      const botJid = normalizeJid(ctx.sock.user?.id || ctx.sock.user?.jid);
      const bot = participants.find(member => normalizeJid(member.id) === botJid);
      if (!bot || !bot.admin) return "⛔ Fè NOVARA admin gwoup la anvan ou itilize .hidetag.";
      const mentions = participants
        .filter(member => !member.admin && member.id && normalizeJid(member.id) !== botJid)
        .map(member => member.id)
        .slice(0, 100);
      if (!mentions.length) return "Pa gen manm ki pa admin pou mansyone.";
      const messageText = String(ctx.text || "").trim() || "📢 Atansyon tout moun!";
      try {
        await ctx.sock.sendMessage(ctx.chatId, { text: messageText, mentions });
      } catch {
        return "❌ NOVARA pa t kapab voye mesaj hidetag la. Verifye dwa admin li.";
      }
      return null;
    }
  });
}

module.exports = { registerHidetagCommand };
