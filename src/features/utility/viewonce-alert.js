"use strict";

function unwrapForDetection(message) {
  let current = message;
  let wrapped = false;
  for (let i = 0; i < 8 && current; i += 1) {
    const next = current.ephemeralMessage?.message
      || current.viewOnceMessage?.message
      || current.viewOnceMessageV2?.message
      || current.viewOnceMessageV2Extension?.message
      || current.documentWithCaptionMessage?.message;
    if (!next) break;
    if (current.viewOnceMessage || current.viewOnceMessageV2 || current.viewOnceMessageV2Extension) wrapped = true;
    current = next;
  }
  return { content: current || {}, wrapped };
}

function isViewOnceMessage(message) {
  const { content, wrapped } = unwrapForDetection(message?.message);
  if (wrapped) return true;
  return Boolean(
    content.imageMessage?.viewOnce
    || content.videoMessage?.viewOnce
    || content.audioMessage?.viewOnce
    || content.documentMessage?.viewOnce
  );
}

function jidFromPhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits ? digits + "@s.whatsapp.net" : "";
}

function jidFromSocketUser(value) {
  // Baileys may append a device id before the server suffix: number:device@s.whatsapp.net.
  // Strip the device suffix before normalizing so it is not mistaken for part of the phone number.
  const user = String(value || "").split("@")[0].split(":")[0];
  return jidFromPhone(user);
}

function senderLabel(message) {
  const key = message?.key || {};
  const jid = key.participant || key.remoteJid || "";
  const phone = String(jid).split("@")[0].split(":")[0].replace(/\D/g, "");
  return phone ? "+" + phone : "Moun ki pa idantifye";
}

async function handleViewOnceAlert(sock, message) {
  const key = message?.key || {};
  if (key.fromMe || !message?.message || key.remoteJid === "status@broadcast") return false;
  if (!isViewOnceMessage(message)) return false;

  const ownerJid = jidFromPhone(process.env.OWNER_NUMBER) || jidFromSocketUser(sock?.user?.id);
  if (!ownerJid) {
    console.warn("[NOVARA/WhatsApp] View Once detected, but no owner JID is configured; alert skipped.");
    return true;
  }

  const kind = (() => {
    const { content } = unwrapForDetection(message.message);
    if (content.imageMessage) return "foto";
    if (content.videoMessage) return "videyo";
    if (content.audioMessage) return "odyo";
    if (content.documentMessage) return "dokiman";
    return "mesaj";
  })();

  const notice = [
    "🔔 NOVARA — Alèt View Once",
    "Yon moun voye yon " + kind + " View Once.",
    "Moun ki voye li: " + senderLabel(message),
    "Chat: " + (key.remoteJid?.endsWith("@g.us") ? "Gwoup" : "Chat prive"),
    "",
    "NOVARA pa telechaje ni konsève kontni sa a."
  ].join("\n");

  try {
    await sock.sendMessage(ownerJid, { text: notice });
  } catch (error) {
    console.error("[NOVARA/WhatsApp] View Once alert failed:", error?.message || error);
  }
  return true;
}

function registerViewOnceInfoCommand(registerCommand) {
  registerCommand({
    name: "viewonce",
    aliases: ["vv2"],
    description: "Eksplike pwoteksyon vi prive View Once; pa telechaje oswa repibliye kontni.",
    platforms: ["whatsapp"],
    execute: () => [
      "🔒 VIEW ONCE — PWOTEKSYON VI PRIVE",
      "WhatsApp View Once fèt pou kontni moun resevwa yon sèl fwa.",
      "NOVARA pa kontoune pwoteksyon sa a, pa telechaje kontni an, epi pa repibliye li.",
      "Lè yon View Once rive, NOVARA ka voye yon alèt metadata bay owner lan sèlman; li pa konsève foto, videyo oswa odyo a."
    ].join("\\n")
  });
}

module.exports = { isViewOnceMessage, handleViewOnceAlert, senderLabel, registerViewOnceInfoCommand };
