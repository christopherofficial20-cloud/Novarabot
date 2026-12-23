"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const configFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "antidelete.json");

function normalizeSessionId(sessionId = "default") {
  const id = String(sessionId || "default");
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) throw new Error("Invalid WhatsApp session ID for antidelete.");
  return id;
}
function readAllConfig() {
  try {
    const value = JSON.parse(fs.readFileSync(configFile, "utf8"));
    if (typeof value?.enabled === "boolean") return { sessions: { default: { enabled: value.enabled } } };
    return value && typeof value.sessions === "object" && value.sessions ? value : { sessions: {} };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] antidelete config:", error.message);
    return { sessions: {} };
  }
}
function readConfig(sessionId = "default") {
  const id = normalizeSessionId(sessionId);
  return { enabled: readAllConfig().sessions[id]?.enabled === true };
}
function writeConfig(enabled, sessionId = "default") {
  const id = normalizeSessionId(sessionId);
  const config = readAllConfig();
  config.sessions[id] = { enabled: Boolean(enabled) };
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  const temp = configFile + "." + id + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(temp, configFile);
  return readConfig(id);
}
function isRevokeMessage(message) {
  const protocol = message?.message?.protocolMessage;
  if (!protocol) return false;
  return protocol.type === 0 || protocol.type === "REVOKE" || protocol.type === "revoke";
}
function jidFromPhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits ? digits + "@s.whatsapp.net" : "";
}
function jidFromSocketUser(value) {
  const user = String(value || "").split("@")[0].split(":")[0];
  return jidFromPhone(user);
}
function senderLabel(key) {
  const jid = key?.participant || key?.remoteJid || "";
  const phone = String(jid).split("@")[0].split(":")[0].replace(/\D/g, "");
  return phone ? "+" + phone : "Moun ki pa idantifye";
}
async function handleDeletedMessage(sock, message, sessionId = "default") {
  if (!readConfig(sessionId).enabled || !isRevokeMessage(message)) return false;
  const revokedKey = message.message.protocolMessage.key || {};
  const chatId = revokedKey.remoteJid || message.key?.remoteJid || "";
  if (!chatId || chatId === "status@broadcast") return true;
  const ownerJid = jidFromPhone(process.env.OWNER_NUMBER) || jidFromSocketUser(sock?.user?.id);
  if (!ownerJid) {
    console.warn("[NOVARA/WhatsApp] Message deletion detected, but no owner JID is configured; alert skipped.");
    return true;
  }
  const group = chatId.endsWith("@g.us");
  const notice = [
    "🔔 NOVARA — Alèt Antidelete",
    "Yon mesaj efase te detekte.",
    "Kont: " + sessionId,
    "Chat: " + (group ? "Gwoup" : "Chat prive"),
    "Moun ki te voye mesaj la: " + senderLabel(revokedKey),
    "ID mesaj la: " + String(revokedKey.id || "pa disponib"),
    "",
    "NOVARA pa konsève ni repibliye tèks, foto, videyo, odyo oswa lòt kontni mesaj la."
  ].join("\n");
  try { await sock.sendMessage(ownerJid, { text: notice }); }
  catch (error) { console.error("[NOVARA/WhatsApp] Antidelete alert failed:", error?.message || error); }
  return true;
}
function registerAntideleteCommand() {
  registerCommand({
    name: "antidelete",
    description: "Voye alèt lè yon mesaj efase (owner sèlman; pa rekipere kontni).",
    permission: "owner",
    platforms: ["whatsapp"],
    execute: ctx => {
      const sessionId = ctx.sessionId || "default";
      const action = String(ctx.args?.[0] || "status").toLowerCase();
      if (action === "status" || action === "get") {
        return "Antidelete (" + sessionId + "): " + (readConfig(sessionId).enabled ? "ON" : "OFF") + "\nItilizasyon: .antidelete on | off | status";
      }
      if (action !== "on" && action !== "off") return "Itilizasyon: .antidelete on | off | status";
      const config = writeConfig(action === "on", sessionId);
      return "Antidelete (" + sessionId + ") " + (config.enabled ? "aktive" : "dezaktive") + ".";
    }
  });
}
module.exports = { normalizeSessionId, readAllConfig, readConfig, writeConfig, isRevokeMessage, handleDeletedMessage, registerAntideleteCommand };
