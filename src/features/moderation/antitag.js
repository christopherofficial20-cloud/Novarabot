"use strict";
const fs = require("node:fs");
const path = require("node:path");

const configFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "antitag.json");
function readStore() {
  try { return JSON.parse(fs.readFileSync(configFile, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") console.error("[NOVARA] antitag store:", error.message); return {}; }
}
function writeStore(store) {
  fs.mkdirSync(path.dirname(configFile), { recursive:true });
  const temp = configFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(store, null, 2), { mode:0o600 });
  fs.renameSync(temp, configFile);
}
function getAntitagConfig(chatId) {
  const config = readStore()[chatId];
  return config && typeof config.enabled === "boolean" ? config : { enabled:false };
}
function setAntitagEnabled(chatId, enabled) {
  const store = readStore();
  store[chatId] = { enabled:Boolean(enabled) };
  writeStore(store);
  return store[chatId];
}
function countMentions(message, text = "") {
  const context = message?.message?.extendedTextMessage?.contextInfo || {};
  const proper = Array.isArray(context.mentionedJid) ? context.mentionedJid : [];
  const numeric = String(text || "").match(/@\d{7,}/g) || [];
  return Math.max(new Set(proper).size, new Set(numeric).size);
}
function isAdmin(participants, jid) {
  const normalized = String(jid || "").split(":")[0];
  return Boolean(normalized) && (participants || []).some(p =>
    ["admin","superadmin"].includes(p.admin) &&
    [p.id,p.jid,p.phoneNumber].some(value => String(value || "").split(":")[0] === normalized)
  );
}
function isMassTag(mentionCount, participantCount) {
  if (!Number.isInteger(mentionCount) || !Number.isInteger(participantCount) || participantCount < 1) return false;
  return mentionCount >= Math.max(3, Math.ceil(participantCount * 0.5)) || mentionCount >= 10;
}
async function handleInboundAntitag(sock, message, text) {
  const chatId = message?.key?.remoteJid;
  if (!chatId?.endsWith("@g.us") || message.key?.fromMe) return false;
  const config = getAntitagConfig(chatId);
  if (!config.enabled) return false;
  const metadata = await sock.groupMetadata(chatId);
  const senderId = message.key.participant || message.participant;
  const botId = sock.user?.id || sock.user?.lid;
  if (isAdmin(metadata.participants, senderId) || !isAdmin(metadata.participants, botId)) return false;
  const count = countMentions(message, text);
  if (!isMassTag(count, (metadata.participants || []).length)) return false;
  await sock.sendMessage(chatId, { delete:message.key });
  await sock.sendMessage(chatId, {
    text:"⚠️ NOVARA detekte yon mesaj ki t ap tag twòp manm. Mesaj la efase.",
    mentions:senderId ? [senderId] : []
  });
  return true;
}
module.exports = { getAntitagConfig, setAntitagEnabled, countMentions, isMassTag, handleInboundAntitag };
