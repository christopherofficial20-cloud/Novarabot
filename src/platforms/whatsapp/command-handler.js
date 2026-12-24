"use strict";
const { executeCommand } = require("../../core/command-registry");
const { isOwner, isPlatformAdmin } = require("../../core/permissions");
const { getPmBlockerConfig } = require("../../features/utility/pmblocker");
const { handleMentionReply } = require("../../features/utility/mention");
const { isBanned } = require("../../features/moderation/ban");
const { handleInboundAntilink } = require("../../features/moderation/antilink");
const { handleInboundBadword } = require("../../features/moderation/antibadword");
const { handleInboundAntitag } = require("../../features/moderation/antitag");
const { handleInboundAntibot } = require("../../features/moderation/antibot");

const pmBlockerNotices = new Map();
const PM_BLOCKER_NOTICE_COOLDOWN_MS = 60 * 1000;
function isDirectChat(chatId) { return /@(s\.whatsapp\.net|c\.us|lid)$/.test(String(chatId || "")); }
function shouldBlockPrivateMessage(sessionId, senderId, fromMe, isGroup) {
  if (fromMe || isGroup || !isDirectChat(senderId?.includes("@") ? senderId : "")) return false;
  const config = getPmBlockerConfig(sessionId || "default");
  return config.enabled && !isOwner({ platform:"whatsapp", senderId });
}
function extractText(message) {
  const m = message.message || {};
  return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || m.documentMessage?.caption || "";
}
function normalizeJid(jid) {
  return String(jid || "").trim().replace(/:\d+(?=@)/, "").toLowerCase();
}
function jidPhone(jid) {
  const value = normalizeJid(jid);
  // LIDs are opaque identifiers, not phone numbers. Never compare their digits
  // with a phone number; use the explicit alternate JID when Baileys supplies it.
  if (!value.endsWith("@s.whatsapp.net") && !value.endsWith("@c.us")) return "";
  return value.split("@")[0].replace(/\D/g, "");
}
function isSelfChatMessage(sock, message) {
  if (!message?.key?.fromMe) return true;
  const key = message.key || {};
  const ownJids = [sock?.user?.id, sock?.user?.lid].map(normalizeJid).filter(Boolean);
  const chatJids = [key.remoteJid, key.remoteJidAlt].map(normalizeJid).filter(Boolean);
  if (chatJids.some(chat => ownJids.includes(chat))) return true;

  const ownPhones = ownJids.map(jidPhone).filter(Boolean);
  const chatPhones = chatJids.map(jidPhone).filter(Boolean);
  return ownPhones.some(phone => chatPhones.includes(phone));
}
function shouldProcessWhatsAppUpsert(type, message, nowMs = Date.now()) {
  if (type === "notify") return true;
  // Baileys may publish messages sent by this account (including self-chat
  // commands) as "append". Only accept fresh outgoing messages so reconnect
  // history cannot replay old commands.
  if (type !== "append" || message?.key?.fromMe !== true) return false;
  const timestampSeconds = Number(message.messageTimestamp);
  if (!Number.isFinite(timestampSeconds) || timestampSeconds <= 0) return false;
  const ageMs = nowMs - timestampSeconds * 1000;
  return ageMs >= -30000 && ageMs <= 120000;
}
function hasCommandPrefix(body) {
  const prefix = process.env.BOT_PREFIX || "!";
  return body.startsWith(prefix) || (prefix !== "." && body.startsWith("."));
}
async function handleWhatsAppMessage(sock, message, options = {}) {
  if (!message?.message) return;
  const fromMe = message.key?.fromMe === true;
  const chatId = message.key.remoteJid;
  const body = extractText(message).trim();
  const isGroup = String(chatId || "").endsWith("@g.us");
  const isSelfChat = isSelfChatMessage(sock, message);
  // Own-account messages are accepted only as explicit commands in self-chat or groups.
  // All other outgoing messages are ignored to prevent bot loops and unintended replies.
  if (fromMe && !(hasCommandPrefix(body) && (isSelfChat || isGroup))) return;
  const senderId = fromMe ? (sock?.user?.id || chatId) : (message.key.participant || chatId);
  if (!fromMe && isGroup && isBanned(chatId, senderId)) return;
  const sessionId = options.sessionId || "default";
  if (!fromMe && !isGroup && isDirectChat(chatId) && shouldBlockPrivateMessage(sessionId, senderId, fromMe, isGroup)) {
    const config = getPmBlockerConfig(sessionId);
    const noticeKey = sessionId + ":" + senderId;
    const lastNotice = pmBlockerNotices.get(noticeKey) || 0;
    if (Date.now() - lastNotice >= PM_BLOCKER_NOTICE_COOLDOWN_MS) {
      pmBlockerNotices.set(noticeKey, Date.now());
      try { await sock.sendMessage(chatId, { text:config.message }, { quoted:message }); }
      catch (error) { console.error("[NOVARA/WhatsApp] PM blocker notice failed:", error?.message || error); }
    }
    return;
  }
  const prefix = process.env.BOT_PREFIX || "!";
  const activePrefix = body.startsWith(prefix) ? prefix : (prefix !== "." && body.startsWith(".") ? "." : null);
  if (!activePrefix) {
    if (fromMe) return;
    try {
      if (await handleMentionReply(sock, message, sessionId)) return;
      if (await handleInboundAntibot(sock, message)) return;
      if (await handleInboundAntitag(sock, message, body)) return;
      if (await handleInboundAntilink(sock, message, body)) return;
      if (await handleInboundBadword(sock, message, body)) return;
    } catch (error) { console.error("[NOVARA/WhatsApp] moderation error", error?.message || error); }
    return;
  }
  const [name, ...args] = body.slice(activePrefix.length).trim().split(/\s+/);
  if (!name) return;
  const contextInfo = message.message.extendedTextMessage?.contextInfo
    || message.message.imageMessage?.contextInfo
    || message.message.videoMessage?.contextInfo
    || message.message.documentMessage?.contextInfo
    || {};
  const context = {
    platform:"whatsapp", sock, message, chatId, senderId, sessionId, isGroup,
    args, text:args.join(" "), mentionedJids:contextInfo.mentionedJid || [],
    repliedParticipant:contextInfo.participant || null, repliedMessageId:contextInfo.stanzaId || null,
    quotedMessage:contextInfo.quotedMessage || null,
    isOwner:false, isAdmin:false
  };
  context.isOwner = fromMe ? true : isOwner(context);
  context.isAdmin = context.isOwner ? true : await isPlatformAdmin(context);
  try {
    const response = await executeCommand(name, context);
    if (response) {
      if (typeof response === "object" && response.text) {
        await sock.sendMessage(chatId, response, { quoted:message });
      } else {
        await sock.sendMessage(chatId, { text:String(response) }, { quoted:message });
      }
    }
  } catch (error) {
    console.error("[NOVARA/WhatsApp] command error", name, error?.message || error);
    await sock.sendMessage(chatId, { text:error?.message || "NOVARA pa t kapab egzekite command sa a." }, { quoted:message });
  }
}
module.exports = { handleWhatsAppMessage, extractText, isSelfChatMessage, hasCommandPrefix, jidPhone, shouldProcessWhatsAppUpsert, isDirectChat, shouldBlockPrivateMessage };
