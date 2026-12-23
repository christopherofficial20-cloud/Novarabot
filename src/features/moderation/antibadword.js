"use strict";
const fs = require("node:fs");
const path = require("node:path");

const configFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "antibadword.json");
function loadStore() {
  try { return JSON.parse(fs.readFileSync(configFile, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") console.error("[NOVARA] antibadword store:", error.message); return {}; }
}
function saveStore(store) {
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  const temp = configFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(temp, configFile);
}
function getBadwordConfig(chatId) {
  const store = loadStore();
  return store[chatId] || { enabled: false, words: [] };
}
function updateBadwordConfig(chatId, updater) {
  const store = loadStore();
  const current = store[chatId] || { enabled: false, words: [] };
  store[chatId] = updater({ enabled: Boolean(current.enabled), words: Array.isArray(current.words) ? current.words : [] });
  saveStore(store);
  return store[chatId];
}
function normalizeWord(value) {
  return String(value || "").trim().toLocaleLowerCase().replace(/\s+/g, " ").slice(0, 64);
}
function containsBadword(text, words) {
  const normalized = String(text || "").toLocaleLowerCase();
  return (words || []).some(word => {
    const safe = normalizeWord(word);
    if (!safe) return false;
    const escaped = safe.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    return new RegExp("(^|[^\\p{L}\\p{N}_])" + escaped + "($|[^\\p{L}\\p{N}_])", "iu").test(normalized);
  });
}
function isAdmin(meta, jid) {
  const normalized = String(jid || "").split(":")[0];
  return (meta.participants || []).some(p =>
    ["admin", "superadmin"].includes(p.admin) &&
    [p.id, p.jid, p.phoneNumber].some(value => String(value || "").split(":")[0] === normalized)
  );
}
async function handleInboundBadword(sock, message, body) {
  const chatId = message.key?.remoteJid;
  if (!chatId?.endsWith("@g.us") || !body) return false;
  const config = getBadwordConfig(chatId);
  if (!config.enabled || !config.words.length) return false;
  const sender = message.key.participant || "";
  const meta = await sock.groupMetadata(chatId);
  const botId = sock.user?.id || sock.user?.lid;
  if (!botId || !isAdmin(meta, botId) || isAdmin(meta, sender)) return false;
  if (!containsBadword(body, config.words)) return false;
  await sock.sendMessage(chatId, { delete: message.key });
  await sock.sendMessage(chatId, { text: "⚠️ Mesaj la te retire paske li gen yon mo gwoup la entèdi." });
  return true;
}
module.exports = { getBadwordConfig, updateBadwordConfig, containsBadword, handleInboundBadword };
