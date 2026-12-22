"use strict";
const { executeCommand } = require("../../core/command-registry");
const { isOwner, isPlatformAdmin } = require("../../core/permissions");

function extractText(message) {
  const m = message.message || {};
  return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption ||
    m.videoMessage?.caption || m.documentMessage?.caption || "";
}

async function handleWhatsAppMessage(sock, message) {
  if (!message?.message || message.key?.fromMe) return;
  const body = extractText(message).trim();
  const prefix = process.env.BOT_PREFIX || ".";
  if (!body.startsWith(prefix)) return;
  const [name, ...args] = body.slice(prefix.length).trim().split(/\s+/);
  if (!name) return;
  const chatId = message.key.remoteJid;
  const senderId = message.key.participant || chatId;
  const isGroup = chatId?.endsWith("@g.us");
  const context = { platform:"whatsapp", sock, message, chatId, senderId, isGroup, args, text:args.join(" "), isOwner:false, authorized:true };
  context.isOwner = isOwner(context);
  context.isAdmin = await isPlatformAdmin(context);
  try {
    const response = await executeCommand(name, context);
    if (response) await sock.sendMessage(chatId, { text:String(response) }, { quoted:message });
  } catch (error) {
    console.error("[NOVARA/WhatsApp] command error", name, error?.message || error);
    await sock.sendMessage(chatId, { text:"NOVARA pa t kapab egzekite command sa a." }, { quoted:message });
  }
}

module.exports = { handleWhatsAppMessage, extractText };
