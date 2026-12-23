"use strict";

const { registerCommand } = require("../../core/command-registry");

function registerStaffCommand() {
  registerCommand({
    name: "staff",
    aliases: ["admins", "adminlist"],
    description: "Montre lis administratè gwoup WhatsApp oswa sèvè Discord la.",
    execute: async ctx => {
      if (ctx.platform === "whatsapp") {
        if (!ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us") || !ctx.sock) {
          return "⛔ Kòmand sa a disponib sèlman nan yon gwoup WhatsApp.";
        }
        let metadata;
        try {
          metadata = await ctx.sock.groupMetadata(ctx.chatId);
        } catch {
          return "❌ NOVARA pa rive jwenn lis administratè yo. Eseye ankò.";
        }
        const admins = (metadata.participants || []).filter(member =>
          member.admin === "admin" || member.admin === "superadmin"
        );
        if (!admins.length) return "Pa gen administratè ki parèt nan lis gwoup sa a.";
        const lines = admins.map((member, index) => {
          const id = String(member.id || "").split("@")[0].split(":")[0];
          const role = member.admin === "superadmin" ? " (Pwopriyetè)" : "";
          return (index + 1) + ". " + (id ? "@" + id : "Manm") + role;
        });
        return ["👥 *ADMINISTRATÈ GWOUP WHATSAPP*", "Gwoup: " + (metadata.subject || "San non"), "Total: " + admins.length, "", ...lines].join("\n");
      }

      if (ctx.platform === "discord") {
        const guild = ctx.guild;
        if (!ctx.isGroup || !guild) {
          return "⛔ Kòmand sa a disponib sèlman andedan yon sèvè Discord.";
        }
        const members = guild.members?.cache;
        if (!members) return "❌ Lis manm Discord yo pa disponib nan koneksyon bot la.";
        const admins = [...members.values()].filter(member =>
          member.permissions?.has("Administrator")
        );
        if (!admins.length) {
          return "Pa gen administratè nan lis manm ki chaje a. Verifye Discord Server Members Intent si lis la pa konplè.";
        }
        const lines = admins.slice(0, 50).map((member, index) =>
          (index + 1) + ". " + (member.user?.tag || member.displayName || member.id)
        );
        return ["👥 **DISCORD SERVER ADMINISTRATORS**", "Sèvè: " + guild.name, "Administratè chaje: " + admins.length, "", ...lines,
          ...(admins.length > 50 ? ["… ak " + (admins.length - 50) + " lòt."] : [])].join("\n");
      }

      return "⛔ Platfòm sa a pa sipòte kòmand staff.";
    }
  });
}

module.exports = { registerStaffCommand };
