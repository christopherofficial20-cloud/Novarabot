"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const file = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "autolike.json");
const reacted = new Set();
const MAX_RECENT = 2000;
const EMOJI = "🔥";

function readConfig() {
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return { status: value.status === true, message: value.message === true, emoji: EMOJI };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] autolike config:", error.message);
    return { status: false, message: false, emoji: EMOJI };
  }
}
function getAutoLikeConfig() { return readConfig(); }
function setAutoLikeConfig(next) {
  const current = readConfig();
  const value = { status: next.status ?? current.status, message: next.message ?? current.message };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
  return readConfig();
}
function remember(key) {
  if (reacted.has(key)) return false;
  reacted.add(key);
  if (reacted.size > MAX_RECENT) reacted.delete(reacted.values().next().value);
  return true;
}
async function handleAutoLike(sock, message) {
  const key = message?.key;
  const chatId = key?.remoteJid;
  if (!key?.id || !chatId || key.fromMe) return false;
  const config = readConfig();
  try {
    if (chatId === "status@broadcast") {
      if (!config.status) return false;
      const sender = key.participant || key.remoteJid;
      const dedupeKey = "status:" + key.id + ":" + sender;
      if (!remember(dedupeKey)) return false;
      await sock.relayMessage("status@broadcast", {
        reactionMessage: {
          key: { remoteJid:"status@broadcast", id:key.id, participant:sender, fromMe:false },
          text:EMOJI
        }
      }, { messageId:key.id, statusJidList:[sender] });
      return true;
    }
    // Message auto-like is intentionally limited to private chats, not groups or broadcasts.
    if (!config.message || chatId.endsWith("@g.us") || chatId.endsWith("@broadcast")) return false;
    const dedupeKey = "message:" + chatId + ":" + key.id;
    if (!remember(dedupeKey)) return false;
    await sock.sendMessage(chatId, { react:{ text:EMOJI, key } });
    return true;
  } catch (error) {
    console.error("[NOVARA] automatic reaction failed:", error?.message || error);
    return false;
  }
}
function registerAutoLikeCommand() {
  registerCommand({
    name:"autolike",
    description:"Aktive oswa dezaktive reyaksyon otomatik 🔥 sou status ak mesaj prive WhatsApp.",
    platforms:["whatsapp"],
    execute:ctx => {
      if (!ctx.isOwner && !ctx.message?.key?.fromMe) return "⛔ Kòmand sa a rezève pou pwopriyetè NOVARA.";
      const [targetRaw, actionRaw] = ctx.args || [];
      const target = String(targetRaw || "get").toLowerCase();
      const action = String(actionRaw || "").toLowerCase();
      const current = getAutoLikeConfig();
      if (target === "get" || target === "status") {
        return "🔥 AUTO-LIKE NOVARA\nStatus: " + (current.status ? "ON" : "OFF") +
          "\nMesaj prive: " + (current.message ? "ON" : "OFF") +
          "\nEmoji: " + EMOJI +
          "\n\nKòmand:\n.autolike status on/off\n.autolike message on/off\n.autolike all on/off";
      }
      if (!["on","off"].includes(action)) return "Itilizasyon: .autolike status on/off | message on/off | all on/off";
      const enabled = action === "on";
      if (target === "status") setAutoLikeConfig({ status:enabled });
      else if (target === "message") setAutoLikeConfig({ message:enabled });
      else if (target === "all") setAutoLikeConfig({ status:enabled, message:enabled });
      else return "Chwazi status, message, oswa all. Egzanp: .autolike message on";
      const updated = getAutoLikeConfig();
      return "🔥 Auto-like mete ajou.\nStatus: " + (updated.status ? "ON" : "OFF") +
        "\nMesaj prive: " + (updated.message ? "ON" : "OFF");
    }
  });
}

module.exports = { getAutoLikeConfig, setAutoLikeConfig, handleAutoLike, registerAutoLikeCommand };
