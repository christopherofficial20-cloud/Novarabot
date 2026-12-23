"use strict";

const { registerCommand } = require("../../core/command-registry");

function registerGroupInfoCommand() {
  registerCommand({
    name: "groupinfo",
    aliases: ["infogroup"],
    description: "Montre enfòmasyon sou gwoup WhatsApp oswa sèvè Discord la.",
    execute: async ctx => {
      if (ctx.platform === "whatsapp") {
        if (!ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us" ) || !ctx.sock) {
          return "⛔ Kòmand sa a disponib sèlman nan yon gwoup WhatsApp.";
        }
        let metadata;
        try {
          metadata = await ctx.sock.groupMetadata(ctx.chatId);
        } catch {
          return "❌ NOVARA pa rive jwenn enfòmasyon gwoup la. Eseye ankò.";
        }
        const participants = metadata.participants || [];
        const admins = participants.filter(member =>
          member.admin === "admin" || member.admin === "superadmin"
        );
        const owner = metadata.owner || admins.find(member => member.admin === "superadmin")?.id;
        const ownerLine = owner ? "\nPwopriyetè: @" + String(owner).split("@")[0].split(":")[0] : "";
        return {
          text: [
            "📋 *ENFÒMASYON GWOUP WHATSAPP*",
            "Non: " + (metadata.subject || "San non"),
            "Manm: " + participants.length,
            "Admin: " + admins.length,
            "Deskripsyon: " + (metadata.desc || "Pa gen deskripsyon."),
            "ID: " + ctx.chatId + ownerLine
          ].join("\n"),
          mentions: [...admins.map(member => member.id).filter(Boolean), ...(owner ? [owner] : [])]
        };
      }

      if (ctx.platform === "discord") {
        const guild = ctx.guild;
        if (!ctx.isGroup || !guild) {
          return "⛔ Kòmand sa a disponib sèlman andedan yon sèvè Discord.";
        }
        const owner = guild.ownerId ? "<@" + guild.ownerId + ">" : "Pa disponib";
        const created = guild.createdAt instanceof Date && !Number.isNaN(guild.createdAt.getTime())
          ? guild.createdAt.toISOString().slice(0, 10)
          : "Pa disponib";
        return [
          "📋 **ENFÒMASYON SÈVÈ DISCORD**",
          "Non: " + (guild.name || "San non"),
          "Manm: " + (Number.isFinite(guild.memberCount) ? guild.memberCount : "Pa disponib"),
          "Pwopriyetè: " + owner,
          "Kreye: " + created,
          "Deskripsyon: " + (guild.description || "Pa gen deskripsyon."),
          "ID: " + guild.id
        ].join("\n");
      }

      return "⛔ Platfòm sa a pa sipòte kòmand groupinfo.";
    }
  });
}

module.exports = { registerGroupInfoCommand };
