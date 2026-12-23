"use strict";
const fs = require("node:fs");
const path = require("node:path");
const configFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "antilink.json");
const LINK_PATTERN = /(?:https?:\/\/|www\.)\S+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?/i;

function isLinkMessage(text) {
  return LINK_PATTERN.test(String(text || ""));
}
function readConfig() {
  try { return JSON.parse(fs.readFileSync(configFile, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") console.error("[NOVARA] antilink config:", error.message); return {}; }
}
function writeConfig(data) {
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  const temp = configFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(temp, configFile);
}
function getAntilinkConfig(chatId) {
  return readConfig()[chatId] || { enabled:false };
}
function setAntilinkConfig(chatId, enabled) {
  const data = readConfig();
  data[chatId] = { enabled:Boolean(enabled) };
  writeConfig(data);
  return data[chatId];
}
function isAdminParticipant(participants, jid) {
  const target = String(jid || "").split(":")[0];
  return (participants || []).some(p =>
    [p.id, p.jid, p.phoneNumber].some(value => String(value || "").split(":")[0] === target) &&
    ["admin", "superadmin"].includes(p.admin)
  );
}
async function handleInboundAntilink(sock, message, text) {
  const chatId = message?.key?.remoteJid;
  if (!chatId?.endsWith("@g.us") || message.key.fromMe || !isLinkMessage(text)) return false;
  const cfg = getAntilinkConfig(chatId);
  if (!cfg.enabled) return false;
  const metadata = await sock.groupMetadata(chatId);
  const senderId = message.key.participant || message.participant;
  // Group admins and the bot itself are exempt.
  if (isAdminParticipant(metadata.participants, senderId)) return false;
  const botId = sock.user?.id || sock.user?.lid;
  if (!isAdminParticipant(metadata.participants, botId)) return false;
  await sock.sendMessage(chatId, { delete:message.key });
  await sock.sendMessage(chatId, {
    text:"⚠️ Pa poste lyen nan gwoup sa a. Mesaj la efase otomatikman.",
    mentions:senderId ? [senderId] : []
  });
  return true;
}
module.exports = { isLinkMessage, getAntilinkConfig, setAntilinkConfig, handleInboundAntilink };
