"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const configFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "welcome.json");
function readAll() {
  try {
    const data = JSON.parse(fs.readFileSync(configFile, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] welcome config:", error.message);
    return {};
  }
}
function writeAll(data) {
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  const temp = configFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(temp, configFile);
}
function getWelcomeConfig(groupId) {
  const config = readAll()[groupId] || {};
  return { enabled: config.enabled === true, message: typeof config.message === "string" ? config.message : "" };
}
function updateWelcomeConfig(groupId, patch) {
  const all = readAll();
  all[groupId] = { ...getWelcomeConfig(groupId), ...patch };
  writeAll(all);
  return all[groupId];
}
function renderWelcomeMessage(template, user, group, description) {
  const safeTemplate = template || "👋 Byenveni {user} nan *{group}*! Nou kontan ou la. 🎉";
  return safeTemplate
    .replace(/\{user\}/g, user)
    .replace(/\{group\}/g, group)
    .replace(/\{description\}/g, description || "Pa gen deskripsyon.");
}
async function handleWelcomeJoin(sock, groupId, participants) {
  if (!String(groupId || "").endsWith("@g.us")) return;
  const config = getWelcomeConfig(groupId);
  if (!config.enabled) return;
  let metadata;
  try { metadata = await sock.groupMetadata(groupId); }
  catch (error) { console.error("[NOVARA/Welcome] group metadata failed:", error.message); return; }
  const groupName = metadata.subject || "gwoup la";
  const description = metadata.desc || "Pa gen deskripsyon.";
  for (const participant of participants || []) {
    const id = typeof participant === "string" ? participant : participant?.id || participant?.phoneNumber || participant?.jid || participant?.lid;
    if (!id || !String(id).includes("@")) continue;
    const name = "@" + String(id).split("@")[0].split(":")[0];
    const text = renderWelcomeMessage(config.message, name, groupName, description);
    try { await sock.sendMessage(groupId, { text, mentions: [id] }); }
    catch (error) { console.error("[NOVARA/Welcome] send failed:", error.message); }
  }
}
function registerWelcomeCommand() {
  registerCommand({
    name: "welcome",
    description: "Aktive oswa konfigire mesaj otomatik pou nouvo manm WhatsApp.",
    permission: "admin",
    platforms: ["whatsapp"],
    execute: async ctx => {
      if (!ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
      const [actionRaw, ...parts] = ctx.args || [];
      const action = String(actionRaw || "get").toLowerCase();
      const value = parts.join(" ").trim();
      if (action === "get" || action === "status") {
        const cfg = getWelcomeConfig(ctx.chatId);
        return "Mesaj akèy: " + (cfg.enabled ? "ON" : "OFF") + "\nMesaj: " + (cfg.message || "Mesaj default NOVARA") + "\nItilizasyon: .welcome on|off|set <mesaj>|reset";
      }
      if (action === "on" || action === "off") {
        updateWelcomeConfig(ctx.chatId, { enabled: action === "on" });
        return action === "on" ? "Mesaj akèy aktive pou nouvo manm yo." : "Mesaj akèy dezaktive.";
      }
      if (action === "set") {
        if (!value) return "Ekri mesaj la apre set. Egzanp: .welcome set Byenveni {user} nan {group}!";
        if (value.length > 500) return "Mesaj la pa dwe depase 500 karaktè.";
        updateWelcomeConfig(ctx.chatId, { message: value });
        return "Nouvo mesaj akèy la anrejistre. Itilize {user}, {group}, {description} kòm varyab.";
      }
      if (action === "reset") {
        updateWelcomeConfig(ctx.chatId, { message: "" });
        return "Mesaj akèy la retounen sou modèl default NOVARA.";
      }
      return "Itilizasyon: .welcome on | off | set <mesaj> | reset | get";
    }
  });
}
module.exports = { getWelcomeConfig, updateWelcomeConfig, renderWelcomeMessage, handleWelcomeJoin, registerWelcomeCommand };
