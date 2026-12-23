"use strict";
const { registerCommand } = require("../../core/command-registry");

function normalizeJid(value) {
  return String(value || "").trim().replace(/:\d+(?=@)/, "");
}
function registerTagNotAdminCommand() {
  registerCommand({
    name: "tagnotadmin",
    description: "Mansyone manm ki pa admin nan gwoup WhatsApp la.",
    permission: "admin",
    platforms: ["whatsapp"],
    execute: async ctx => {
      if (ctx.platform !== "whatsapp" || !ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us")) {
        return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
      }
      let metadata;
      try {
        metadata = await ctx.sock.groupMetadata(ctx.chatId);
      } catch {
        return "NOVARA pa rive jwenn lis manm gwoup la. Eseye ankò.";
      }
      const participants = Array.isArray(metadata?.participants) ? metadata.participants : [];
      const botJid = normalizeJid(ctx.sock.user?.id || ctx.sock.user?.jid);
      const bot = participants.find(member =>
        [member.id, member.jid, member.phoneNumber].some(value => normalizeJid(value) === botJid)
      );
      if (!bot || !["admin", "superadmin"].includes(bot.admin)) {
        return "Mete NOVARA kòm admin gwoup la anvan.";
      }
      const mentions = participants
        .filter(member =>
          member.id &&
          !["admin", "superadmin"].includes(member.admin) &&
          normalizeJid(member.id) !== botJid
        )
        .map(member => member.id)
        .slice(0, 100);
      if (!mentions.length) return "Pa gen manm ki pa admin pou mansyone.";
      const messageText = String(ctx.text || "").trim() || "🔊 Bonjou tout moun ki pa admin!";
      return { text: messageText + "\n\n" + mentions.map(id => "@" + String(id).split("@")[0].split(":")[0]).join("\n"), mentions };
    }
  });
}
module.exports = { registerTagNotAdminCommand, normalizeJid };
