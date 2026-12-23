"use strict";

const { downloadMediaMessage } = require("@whiskeysockets/baileys");

const MAX_RECENT_STATUSES = 80;
const STATUS_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_MEDIA_BYTES = 15 * 1024 * 1024;
const recentStatuses = new Map();

function unwrap(message) {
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

function rememberStatusMessage(message, now = Date.now()) {
  const key = message?.key;
  if (!key?.id || key.remoteJid !== "status@broadcast" || key.fromMe || !message.message) return false;
  recentStatuses.set(key.id, { message, savedAt: now });
  while (recentStatuses.size > MAX_RECENT_STATUSES) {
    recentStatuses.delete(recentStatuses.keys().next().value);
  }
  return true;
}

function findRecentStatus(id, now = Date.now()) {
  if (!id) return null;
  const entry = recentStatuses.get(id);
  if (!entry) return null;
  if (now - entry.savedAt > STATUS_TTL_MS) {
    recentStatuses.delete(id);
    return null;
  }
  return entry.message;
}

function quotedContext(message) {
  const content = message?.message || {};
  return content.extendedTextMessage?.contextInfo
    || content.imageMessage?.contextInfo
    || content.videoMessage?.contextInfo
    || content.documentMessage?.contextInfo
    || null;
}

function statusPayload(content) {
  const message = unwrap(content) || {};
  if (message.imageMessage) return { type: "image", media: message.imageMessage, caption: message.imageMessage.caption || "" };
  if (message.videoMessage) return { type: "video", media: message.videoMessage, caption: message.videoMessage.caption || "" };
  if (message.audioMessage) return { type: "audio", media: message.audioMessage };
  const text = message.conversation || message.extendedTextMessage?.text;
  if (text) return { type: "text", text };
  return null;
}

async function saveStatusCommand(context) {
  const { sock, chatId, message } = context;
  const reply = text => sock.sendMessage(chatId, { text }, { quoted: message });
  const quoted = quotedContext(message);
  if (!quoted?.stanzaId || !quoted.quotedMessage) {
    return reply("💾 Pou sove yon status: reponn dirèkteman sou status la, epi voye .savestatus. Auto-save rete dezaktive.");
  }

  const cached = findRecentStatus(quoted.stanzaId);
  const source = cached?.message || {
    key: {
      remoteJid: "status@broadcast",
      id: quoted.stanzaId,
      participant: quoted.participant || null,
      fromMe: false
    },
    message: quoted.quotedMessage
  };
  const payload = statusPayload(source.message) || statusPayload(quoted.quotedMessage);
  if (!payload) return reply("❌ Mwen pa kapab sove kalite status sa a. Eseye yon foto, videyo, odyo oswa tèks.");

  try {
    if (payload.type === "text") {
      await sock.sendMessage(chatId, { text: "💾 Status sove\n\n" + payload.text });
    } else {
      const buffer = Buffer.from(await downloadMediaMessage(
        source,
        "buffer",
        {},
        { logger: undefined, reuploadRequest: sock.updateMediaMessage }
      ));
      if (!buffer.length || buffer.length > MAX_MEDIA_BYTES) {
        return reply("❌ Fichye status la vid oswa li depase limit 15 MB.");
      }
      if (payload.type === "image") {
        await sock.sendMessage(chatId, { image: buffer, caption: "💾 Status sove" + (payload.caption ? "\n\n" + payload.caption : "") });
      } else if (payload.type === "video") {
        await sock.sendMessage(chatId, { video: buffer, mimetype: "video/mp4", caption: "💾 Status sove" + (payload.caption ? "\n\n" + payload.caption : "") });
      } else {
        await sock.sendMessage(chatId, { audio: buffer, mimetype: payload.media.mimetype || "audio/ogg; codecs=opus", ptt: !!payload.media.ptt });
      }
    }
    return reply("✅ Mwen sove status la nan chat prive NOVARA ou a.");
  } catch (error) {
    console.error("[NOVARA/savestatus] save failed:", error?.message || error);
    return reply("❌ Mwen pa rive telechaje status sa a. Verifye si li toujou disponib, epi eseye ankò.");
  }
}

function registerSaveStatusCommand() {
  const { registerCommand } = require("../../core/command-registry");
  registerCommand({
    name: "savestatus",
    aliases: ["save-status"],
    description: "Sove manyèlman yon status lè owner lan reponn sou li.",
    permission: "owner",
    platforms: ["whatsapp"],
    execute: saveStatusCommand
  });
}

module.exports = { registerSaveStatusCommand, rememberStatusMessage, findRecentStatus, saveStatusCommand };
