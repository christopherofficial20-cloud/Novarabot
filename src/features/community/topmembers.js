"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const dataFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "message-counts.json");
function readAll() {
  try {
    const data = JSON.parse(fs.readFileSync(dataFile, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA/TopMembers] read failed:", error.message);
    return {};
  }
}
function writeAll(data) {
  fs.mkdirSync(path.dirname(dataFile), { recursive:true });
  const temp = dataFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data), { mode:0o600 });
  fs.renameSync(temp, dataFile);
}
function incrementMessageCount(message) {
  const key = message?.key || {};
  const groupId = key.remoteJid;
  const userId = key.participant || key.remoteJid;
  if (key.fromMe || !String(groupId || "").endsWith("@g.us") || !String(userId || "").includes("@")) return false;
  const all = readAll();
  if (!all[groupId] || typeof all[groupId] !== "object") all[groupId] = {};
  all[groupId][userId] = (Number(all[groupId][userId]) || 0) + 1;
  writeAll(all);
  return true;
}
function getTopMembers(groupId, limit = 5) {
  const counts = readAll()[groupId] || {};
  return Object.entries(counts)
    .filter(([id, count]) => id.includes("@") && Number.isFinite(Number(count)) && Number(count) > 0)
    .sort((a,b) => Number(b[1]) - Number(a[1]) || a[0].localeCompare(b[0]))
    .slice(0, Math.max(1, Math.min(10, Number(limit) || 5)))
    .map(([id, count]) => ({ id, count:Number(count) }));
}
function registerTopMembersCommand() {
  registerCommand({
    name:"topmembers",
    description:"Montre 5 manm ki pi aktif nan gwoup WhatsApp sa a.",
    platforms:["whatsapp"],
    execute:async ctx => {
      if (!ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
      const top = getTopMembers(ctx.chatId, 5);
      if (!top.length) return "Pa gen aktivite anrejistre pou gwoup sa a ankò. NOVARA ap kòmanse konte mesaj depi kounye a.";
      const lines = top.map((member,index) => (index + 1) + ". @" + member.id.split("@")[0].split(":")[0] + " — " + member.count + " mesaj");
      await ctx.sock.sendMessage(ctx.chatId, { text:"🏆 *Top manm gwoup la*\n\n" + lines.join("\n"), mentions:top.map(member => member.id) });
      return null;
    }
  });
}
module.exports = { incrementMessageCount, getTopMembers, registerTopMembersCommand };
