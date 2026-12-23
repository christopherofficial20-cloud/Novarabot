"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const configFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "goodbye.json");
function readAll() {
  try {
    const data = JSON.parse(fs.readFileSync(configFile, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] goodbye config:", error.message);
    return {};
  }
}
function writeAll(data) {
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  const temp = configFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(temp, configFile);
}
function getGoodbyeConfig(groupId) {
  const config = readAll()[groupId] || {};
  return { enabled: config.enabled === true, message: typeof config.message === "string" ? config.message : "" };
}
function updateGoodbyeConfig(groupId, patch) {
  const all = readAll();
  all[groupId] = { ...getGoodbyeConfig(groupId), ...patch };
  writeAll(all);
  return all[groupId];
}
function renderGoodbyeMessage(template, user, group) {
  const safeTemplate = template || "👋 {user} kite *{group}*. N ap swete w tout sa ki bon!";
  return safeTemplate.replace(/\{user\}/g, user).replace(/\{group\}/g, group || "gwoup la");
}
async function handleGoodbyeLeave(sock, groupId, participants) {
  if (!String(groupId || "").endsWith("@g.us")) return;
  const config = getGoodbyeConfig(groupId);
  if (!config.enabled) return;
  let metadata;
  try { metadata = await sock.groupMetadata(groupId); }
  catch (error) { console.error("[NOVARA/Goodbye] group metadata failed:", error.message); return; }
  for (const participant of participants || []) {
    const id = typeof participant === "string" ? participant : participant?.id || participant?.phoneNumber || participant?.jid || participant?.lid;
    if (!id || !String(id).includes("@")) continue;
    const name = "@" + String(id).split("@")[0].split(":")[0];
    try {
      await sock.sendMessage(groupId, {
        text: renderGoodbyeMessage(config.message, name, metadata.subject || "gwoup la"),
        mentions: [id]
      });
    } catch (error) {
      console.error("[NOVARA/Goodbye] send failed:", error.message);
    }
  }
}
function registerGoodbyeCommand() {
  registerCommand({
    name: "goodbye",
    description: "Aktive oswa konfigire mesaj otomatik lè yon manm kite gwoup WhatsApp.",
    permission: "admin",
    platforms: ["whatsapp"],
    execute: async ctx => {
      if (!ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
      const [actionRaw, ...parts] = ctx.args || [];
      const action = String(actionRaw || "get").toLowerCase();
      const value = parts.join(" ").trim();
      if (action === "get" || action === "status") {
        const cfg = getGoodbyeConfig(ctx.chatId);
        return "Mesaj depa: " + (cfg.enabled ? "ON" : "OFF") + "\nMesaj: " + (cfg.message || "Mesaj default NOVARA") + "\nItilizasyon: .goodbye on|off|set <mesaj>|reset";
      }
      if (action === "on" || action === "off") {
        updateGoodbyeConfig(ctx.chatId, { enabled: action === "on" });
        return action === "on" ? "Mesaj depa aktive." : "Mesaj depa dezaktive.";
      }
      if (action === "set") {
        if (!value) return "Ekri mesaj la apre set. Egzanp: .goodbye set {user} kite {group}.";
        if (value.length > 500) return "Mesaj la pa dwe depase 500 karaktè.";
        updateGoodbyeConfig(ctx.chatId, { message: value });
        return "Nouvo mesaj depa a anrejistre. Itilize {user} ak {group}.";
      }
      if (action === "reset") {
        updateGoodbyeConfig(ctx.chatId, { message: "" });
        return "Mesaj depa a retounen sou modèl default NOVARA.";
      }
      return "Itilizasyon: .goodbye on | off | set <mesaj> | reset | get";
    }
  });
}
module.exports = { getGoodbyeConfig, updateGoodbyeConfig, renderGoodbyeMessage, handleGoodbyeLeave, registerGoodbyeCommand };
