"use strict";
const { executeCommand } = require("../../core/command-registry");
const { isOwner, isPlatformAdmin } = require("../../core/permissions");
const { isBanned } = require("../../features/moderation/ban");
const { handleInboundAntilink } = require("../../features/moderation/antilink");
const { handleInboundBadword } = require("../../features/moderation/antibadword");
const { handleInboundAntitag } = require("../../features/moderation/antitag");
const { handleInboundAntibot } = require("../../features/moderation/antibot");

function extractText(message) {
  const m = message.message || {};
  return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || m.documentMessage?.caption || "";
}
function jidPhone(jid) {
  return String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
}
function isSelfChatMessage(sock, message) {
  if (!message?.key?.fromMe) return true;
  const remoteJid = String(message.key.remoteJid || "");
  const ownJid = String(sock?.user?.id || "");
  if (remoteJid && ownJid && remoteJid === ownJid) return true;
  const ownPhone = jidPhone(ownJid);
  const chatPhone = jidPhone(remoteJid);
  return Boolean(ownPhone && chatPhone && ownPhone === chatPhone);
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
  const prefix = process.env.BOT_PREFIX || "!";
  const activePrefix = body.startsWith(prefix) ? prefix : (prefix !== "." && body.startsWith(".") ? "." : null);
  if (!activePrefix) {
    if (fromMe) return;
    try {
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
    platform:"whatsapp", sock, message, chatId, senderId, sessionId:options.sessionId || "default", isGroup,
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
module.exports = { handleWhatsAppMessage, extractText, isSelfChatMessage, hasCommandPrefix };
