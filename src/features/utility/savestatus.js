"use strict";

const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const { registerCommand } = require("../../core/command-registry");

const STATUS_JID = "status@broadcast";
const MAX_STATUS_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_MEDIA_BYTES = 15 * 1024 * 1024;
const MAX_CACHED_STATUSES = 100;
const recentStatuses = new Map();

function unwrapMessage(message) {
  let current = message;
  for (let i = 0; i < 5 && current; i += 1) {
    const next = current.ephemeralMessage?.message
      || current.viewOnceMessage?.message
      || current.viewOnceMessageV2?.message
      || current.viewOnceMessageV2Extension?.message;
    if (!next) break;
    current = next;
  }
  return current || null;
}

function getContextInfo(message) {
  const content = message?.message || {};
  return content.extendedTextMessage?.contextInfo
    || content.imageMessage?.contextInfo
    || content.videoMessage?.contextInfo
    || content.documentMessage?.contextInfo
    || content.audioMessage?.contextInfo
    || content.stickerMessage?.contextInfo
    || null;
}

function isStatusMessage(message) {
  return message?.key?.remoteJid === STATUS_JID
    && Boolean(message.key.id)
    && message.key.fromMe !== true
    && Boolean(message.message);
}

function captureStatus(message, now = Date.now()) {
  if (!isStatusMessage(message)) return false;
  recentStatuses.set(message.key.id, { message, capturedAt: now });
  while (recentStatuses.size > MAX_CACHED_STATUSES) {
    recentStatuses.delete(recentStatuses.keys().next().value);
  }
  return true;
}

function findRecentStatus(id, now = Date.now()) {
  if (!id) return null;
  const entry = recentStatuses.get(id);
  if (!entry) return null;
  if (now - entry.capturedAt > MAX_STATUS_AGE_MS) {
    recentStatuses.delete(id);
    return null;
  }
  return entry.message;
}

function statusContentType(content) {
  const message = unwrapMessage(content) || {};
  if (message.imageMessage) return "image";
  if (message.videoMessage) return "video";
  if (message.audioMessage) return "audio";
  if (message.conversation || message.extendedTextMessage?.text) return "text";
  return null;
}

function ownerJid(sock) {
  const raw = String(sock?.user?.id || "").split(":")[0];
  if (raw.endsWith("@s.whatsapp.net")) return raw;
  const digits = raw.split("@")[0].replace(/\D/g, "");
  return digits.length >= 8 ? digits + "@s.whatsapp.net" : null;
}

async function streamToBuffer(stream) {
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    total += chunk.length;
    if (total > MAX_MEDIA_BYTES) throw new Error("Medya a twò gwo (limit 15 MB).");
    chunks.push(Buffer.from(chunk));
  }
  if (!total) throw new Error("WhatsApp pa t retounen medya status la.");
  return Buffer.concat(chunks);
}

async function buildSavedPayload(content) {
  const message = unwrapMessage(content) || {};
  if (message.imageMessage) {
    const media = message.imageMessage;
    const buffer = await streamToBuffer(await downloadContentFromMessage(media, "image"));
    return { image: buffer, caption: media.caption || "💾 Status sove pa NOVARA." };
  }
  if (message.videoMessage) {
    const media = message.videoMessage;
    const buffer = await streamToBuffer(await downloadContentFromMessage(media, "video"));
    return { video: buffer, mimetype: media.mimetype || "video/mp4", caption: media.caption || "💾 Status sove pa NOVARA." };
  }
  if (message.audioMessage) {
    const media = message.audioMessage;
    const buffer = await streamToBuffer(await downloadContentFromMessage(media, "audio"));
    return { audio: buffer, mimetype: media.mimetype || "audio/ogg; codecs=opus", ptt: media.ptt === true };
  }
  const text = message.conversation || message.extendedTextMessage?.text;
  if (text) return { text: "💾 Status sove pa NOVARA.\n\n" + text };
  throw new Error("Kalite status sa a poko sipòte.");
}

async function saveStatusCommand(ctx) {
  if (!ctx.isOwner) return "⛔ Kòmand sa a rezève pou pwopriyetè NOVARA.";
  const context = getContextInfo(ctx.message);
  const statusId = context?.stanzaId;
  const cached = findRecentStatus(statusId);
  const quoted = unwrapMessage(context?.quotedMessage);
  const content = statusContentType(cached?.message?.message)
    ? cached.message.message
    : statusContentType(quoted) ? quoted : null;

  // Require proof that the replied-to message is a status, not an ordinary chat message.
  if (!statusId || (!cached && context?.remoteJid !== STATUS_JID) || !content) {
    return "Pou sove yon status: reponn dirèkteman sou status la epi voye .savestatus.\nNOVARA sipòte tèks, foto, videyo ak odyo.";
  }

  const destination = ownerJid(ctx.sock);
  if (!destination) return "NOVARA pa kapab idantifye chat prive pwopriyetè a.";
  try {
    const payload = await buildSavedPayload(content);
    await ctx.sock.sendMessage(destination, payload);
    return "✅ Status la sove nan chat prive NOVARA ou.";
  } catch (error) {
    console.error("[NOVARA/SaveStatus] save failed:", error?.message || error);
    return "❌ NOVARA pa t kapab sove status sa a: " + (error?.message || "erè enkoni");
  }
}

function registerSaveStatusCommand() {
  registerCommand({
    name: "savestatus",
    aliases: ["ss"],
    description: "Sove manyèlman yon status WhatsApp lè ou reponn sou li.",
    permission: "owner",
    platforms: ["whatsapp"],
    execute: saveStatusCommand
  });
}

module.exports = {
  captureStatus,
  findRecentStatus,
  getContextInfo,
  isStatusMessage,
  statusContentType,
  unwrapMessage,
  buildSavedPayload,
  registerSaveStatusCommand
};
