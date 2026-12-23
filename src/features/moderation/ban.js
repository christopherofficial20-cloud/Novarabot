"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const file = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "banned-users.json");
function normalizeJid(value) {
  return String(value || "").trim().replace(/:\d+(?=@)/, "");
}
function readBanned() {
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).map(([group, users]) => [
      group, Array.isArray(users) ? [...new Set(users.map(normalizeJid).filter(Boolean))] : []
    ]));
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] banned users store:", error.message);
    return {};
  }
}
function writeBanned(groups) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(groups, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
}
function isBanned(chatId, jid) {
  const target = normalizeJid(jid);
  return Boolean(target && chatId) && (readBanned()[String(chatId)] || []).includes(target);
}
function targetFrom(ctx) {
  return normalizeJid(ctx.mentionedJids?.[0] || ctx.repliedParticipant || "");
}
function registerBanCommands() {
  registerCommand({
    name: "ban",
    description: "Anpeche yon manm itilize kòmand NOVARA nan gwoup sa a.",
    permission: "admin",
    platforms: ["whatsapp"],
    execute: async ctx => {
      if (!ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
      const target = targetFrom(ctx);
      if (!target) return "Tag manm nan oswa reponn mesaj li. Itilize: !ban @manm";
      const meta = await ctx.sock.groupMetadata(ctx.chatId);
      const member = (meta.participants || []).find(p => normalizeJid(p.id || p.jid) === target);
      if (!member) return "Moun sa a pa nan gwoup la.";
      if (member.admin) return "Ou pa kapab bloke yon admin gwoup.";
      if (normalizeJid(ctx.sock.user?.id) === target) return "NOVARA pa kapab bloke tèt li.";
      const groups = readBanned();
      const users = groups[ctx.chatId] || [];
      if (users.includes(target)) return "Manm sa a deja bloke pou kòmand NOVARA.";
      groups[ctx.chatId] = [...users, target];
      writeBanned(groups);
      return "🚫 Manm nan pa kapab itilize kòmand NOVARA nan gwoup sa a ankò. Sa pa retire li nan gwoup la.";
    }
  });
  registerCommand({
    name: "unban",
    description: "Retabli aksè yon manm nan kòmand NOVARA nan gwoup sa a.",
    permission: "admin",
    platforms: ["whatsapp"],
    execute: ctx => {
      if (!ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
      const target = targetFrom(ctx);
      if (!target) return "Tag manm nan oswa reponn mesaj li. Itilize: !unban @manm";
      const groups = readBanned();
      const users = groups[ctx.chatId] || [];
      if (!users.includes(target)) return "Manm sa a pa sou lis bloke gwoup sa a.";
      groups[ctx.chatId] = users.filter(id => id !== target);
      if (!groups[ctx.chatId].length) delete groups[ctx.chatId];
      writeBanned(groups);
      return "✅ Manm nan kapab itilize kòmand NOVARA nan gwoup sa a ankò.";
    }
  });
}
module.exports = { registerBanCommands, isBanned, normalizeJid };
