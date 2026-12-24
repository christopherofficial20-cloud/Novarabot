"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

function dataRoot() { return path.resolve(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data")); }
function configPath(sessionId) {
  const id = String(sessionId || "");
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error("ID sesyon WhatsApp la pa valab.");
  return path.join(dataRoot(), "mention", id + ".json");
}
function getMentionConfig(sessionId) {
  try {
    const value = JSON.parse(fs.readFileSync(configPath(sessionId), "utf8"));
    return { enabled: value.enabled === true };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] mention config:", error.message);
    return { enabled: false };
  }
}
function setMentionConfig(sessionId, enabled) {
  if (typeof enabled !== "boolean") throw new TypeError("Eta mention dwe on oswa off.");
  const file = configPath(sessionId);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(temp, JSON.stringify({ enabled }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
  return getMentionConfig(sessionId);
}
function normalizeJid(value) {
  return String(value || "").trim().replace(/:\d+(?=@)/, "").toLowerCase();
}
async function handleMentionReply(sock, message, sessionId) {
  if (!message?.key || message.key.fromMe || !String(message.key.remoteJid || "").endsWith("@g.us")) return false;
  if (!getMentionConfig(sessionId).enabled) return false;
  const botJids = [sock?.user?.id, sock?.user?.lid].map(normalizeJid).filter(Boolean);
  if (!botJids.length) return false;
  const msg = message.message || {};
  const contexts = [
    msg.extendedTextMessage?.contextInfo,
    msg.imageMessage?.contextInfo,
    msg.videoMessage?.contextInfo,
    msg.documentMessage?.contextInfo,
    msg.audioMessage?.contextInfo
  ].filter(Boolean);
  const mentioned = contexts.flatMap(item => Array.isArray(item.mentionedJid) ? item.mentionedJid : []);
  if (!mentioned.some(jid => botJids.includes(normalizeJid(jid)))) return false;
  await sock.sendMessage(message.key.remoteJid, { text: "Hi 👋" }, { quoted: message });
  return true;
}
function registerMentionCommand() {
  registerCommand({
    name: "mention",
    description: "Aktive oswa dezaktive repons NOVARA lè yo tag li nan gwoup.",
    permission: "owner",
    platforms: ["whatsapp"],
    execute: context => {
      const sessionId = context.sessionId || "default";
      const action = String(context.args?.[0] || "status").toLowerCase();
      if (action === "status" || action === "get") {
        return "💬 MENTION REPLY\nEta: " + (getMentionConfig(sessionId).enabled ? "ON" : "OFF") +
          "\n\n.mention on — aktive repons lè yo tag NOVARA\n.mention off — dezaktive li";
      }
      if (action !== "on" && action !== "off") return "Itilizasyon: .mention on | off | status";
      const config = setMentionConfig(sessionId, action === "on");
      return "✅ Mention reply " + (config.enabled ? "aktive" : "dezaktive") + " pou sesyon sa a sèlman.";
    }
  });
}
module.exports = { getMentionConfig, setMentionConfig, handleMentionReply, registerMentionCommand, normalizeJid };
