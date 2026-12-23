"use strict";
const fs = require("node:fs");
const path = require("node:path");

const configFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "antibot.json");
const recent = new Map();

function readStore() {
  try { return JSON.parse(fs.readFileSync(configFile, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") console.error("[NOVARA] antibot store:", error.message); return {}; }
}
function writeStore(store) {
  fs.mkdirSync(path.dirname(configFile), { recursive:true });
  const temp = configFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(store, null, 2), { mode:0o600 });
  fs.renameSync(temp, configFile);
}
function getAntibotConfig(chatId) {
  const value = readStore()[chatId];
  return value && typeof value.enabled === "boolean" ? value : { enabled:false };
}
function setAntibotEnabled(chatId, enabled) {
  const store = readStore();
  store[chatId] = { enabled:Boolean(enabled) };
  writeStore(store);
  return store[chatId];
}
function isBaileysBotId(id) {
  if (typeof id !== "string") return false;
  if (id.startsWith("BAE5") && id.length === 16) return true;
  if (id.startsWith("3EB0") && [12,20,22,40].includes(id.length)) return true;
  if (id.startsWith("B24E") && id.length === 20) return true;
  return /^NJX-[A-F0-9]{8,}$/i.test(id) || /^[A-Z0-9]{2,8}-[A-F0-9]{8,}$/i.test(id);
}
function isAdmin(participants, jid) {
  const normalized = String(jid || "").split(":")[0];
  return Boolean(normalized) && (participants || []).some(p =>
    ["admin","superadmin"].includes(p.admin) &&
    [p.id,p.jid,p.phoneNumber].some(value => String(value || "").split(":")[0] === normalized)
  );
}
async function handleInboundAntibot(sock, message) {
  const chatId = message?.key?.remoteJid;
  const msgId = message?.key?.id;
  if (!chatId?.endsWith("@g.us") || message.key?.fromMe || !isBaileysBotId(msgId)) return false;
  if (!getAntibotConfig(chatId).enabled) return false;
  const dedupeKey = chatId + ":" + msgId;
  const now = Date.now();
  if (recent.has(dedupeKey) && now - recent.get(dedupeKey) < 20000) return false;
  recent.set(dedupeKey, now);
  if (recent.size > 300) for (const [key, timestamp] of recent) if (now - timestamp > 60000) recent.delete(key);

  const sender = message.key.participant || message.participant || "";
  const metadata = await sock.groupMetadata(chatId);
  const botId = sock.user?.id || sock.user?.lid;
  if (!isAdmin(metadata.participants, botId) || isAdmin(metadata.participants, sender)) return false;

  // Message-ID fingerprints are heuristic, so NOVARA only warns; it never deletes or kicks.
  await sock.sendMessage(chatId, {
    text:"🤖 NOVARA remake yon ID mesaj ki sanble soti nan yon lòt bot. Sa se yon endis, pa yon prèv; verifye aktivite a anvan ou pran mezi.",
    mentions:sender ? [sender] : []
  });
  return true;
}
module.exports = { getAntibotConfig, setAntibotEnabled, isBaileysBotId, handleInboundAntibot };
