"use strict";
function normalizePhone(value) { return String(value || "").replace(/\D/g, ""); }

function isOwner(context) {
  if (context.platform === "discord") {
    return Boolean(process.env.OWNER_DISCORD_ID) && context.senderId === process.env.OWNER_DISCORD_ID;
  }
  return Boolean(process.env.OWNER_NUMBER) &&
    normalizePhone(context.senderId).includes(normalizePhone(process.env.OWNER_NUMBER));
}

async function isPlatformAdmin(context) {
  if (isOwner(context)) return true;
  if (context.platform === "discord") return Boolean(context.member?.permissions?.has?.("Administrator"));
  if (!context.isGroup || !context.sock?.groupMetadata) return false;
  try {
    const metadata = await context.sock.groupMetadata(context.chatId);
    return metadata.participants.some(p => p.id === context.senderId && ["admin","superadmin"].includes(p.admin));
  } catch { return false; }
}
module.exports = { isOwner, isPlatformAdmin };
