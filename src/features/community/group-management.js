"use strict";

const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const normalizeJid = value => String(value || "").trim().replace(/:\d+(?=@)/, "").toLowerCase();

function validateGroupText(value, maxLength) {
  const text = String(value || "").trim();
  if (!text) return { ok:false, reason:"empty" };
  if (text.length > maxLength) return { ok:false, reason:"too_long" };
  return { ok:true, value:text };
}

function isBotGroupAdmin(sock, participants) {
  const ownIds = [sock?.user?.id, sock?.user?.lid].map(normalizeJid).filter(Boolean);
  return (participants || []).some(participant =>
    ["admin","superadmin"].includes(participant.admin)
    && [participant.id, participant.jid, participant.phoneNumber]
      .some(value => ownIds.includes(normalizeJid(value)))
  );
}

function isSenderGroupAdmin(ctx, participants) {
  const senderIds = [ctx.senderId, ctx.message?.key?.participantAlt]
    .map(normalizeJid).filter(Boolean);
  return (participants || []).some(participant =>
    ["admin", "superadmin"].includes(participant.admin)
    && [participant.id, participant.jid, participant.phoneNumber]
      .map(normalizeJid).some(id => id && senderIds.includes(id))
  );
}

async function requireGroupAdminContext(ctx) {
  if (ctx.platform !== "whatsapp" || !ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us")) {
    throw new Error("Kòmand sa a mache sèlman nan yon gwoup WhatsApp.");
  }
  if (!ctx.isAdmin) throw new Error("Se sèlman admin gwoup la ki ka itilize kòmand sa a.");
  if (!ctx.sock?.groupMetadata) throw new Error("Sèvis enfòmasyon gwoup la pa disponib.");
  const metadata = await ctx.sock.groupMetadata(ctx.chatId);
  if (!isSenderGroupAdmin(ctx, metadata.participants)) {
    throw new Error("Se sèlman yon administratè aktyèl gwoup la ki ka itilize kòmand sa a.");
  }
  if (!isBotGroupAdmin(ctx.sock, metadata.participants)) {
    throw new Error("Mete NOVARA kòm admin gwoup la anvan.");
  }
  return metadata;
}

function quotedImage(ctx) {
  const quoted = ctx.quotedMessage;
  if (!quoted) return null;
  if (quoted.imageMessage) return { message:quoted.imageMessage, type:"image" };
  if (quoted.stickerMessage) return { message:quoted.stickerMessage, type:"sticker" };
  return null;
}

async function updateGroupPhoto(ctx) {
  await requireGroupAdminContext(ctx);
  const media = quotedImage(ctx);
  if (!media) return "Reponn yon foto oswa yon sticker ak .setgpp.";
  const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
  const sharp = require("sharp");
  const stream = await downloadContentFromMessage(media.message, media.type);
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    total += chunk.length;
    if (total > MAX_IMAGE_BYTES) throw new Error("Foto a twò gwo. Limit la se 8 MB.");
    chunks.push(chunk);
  }
  if (!total) throw new Error("Mwen pa rive telechaje foto a.");
  const buffer = Buffer.concat(chunks);
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "novara-group-photo-"));
  const imagePath = path.join(tempDir, "group-profile.jpg");
  try {
    await sharp(buffer, { limitInputPixels: 40000000 })
      .rotate()
      .resize(640, 640, { fit:"cover" })
      .jpeg({ quality:85 })
      .toFile(imagePath);
    await ctx.sock.updateProfilePicture(ctx.chatId, { url:imagePath });
  } finally {
    await fs.rm(tempDir, { recursive:true, force:true });
  }
  return "Foto gwoup la chanje avèk siksè.";
}

function registerGroupManagementCommands(registerCommand) {
  registerCommand({
    name:"setgname",
    description:"Chanje non gwoup WhatsApp la (admin sèlman).",
    platforms:["whatsapp"],
    permission:"admin",
    execute:async ctx => {
      await requireGroupAdminContext(ctx);
      const result = validateGroupText((ctx.args || []).join(" "), 100);
      if (!result.ok) return result.reason === "too_long"
        ? "Non gwoup la pa dwe depase 100 karaktè."
        : "Itilizasyon: .setgname nouvo_non_gwoup_la";
      await ctx.sock.groupUpdateSubject(ctx.chatId, result.value);
      return "Non gwoup la chanje avèk siksè.";
    }
  });
  registerCommand({
    name:"setgdesc",
    description:"Chanje deskripsyon gwoup WhatsApp la (admin sèlman).",
    platforms:["whatsapp"],
    permission:"admin",
    execute:async ctx => {
      await requireGroupAdminContext(ctx);
      const result = validateGroupText((ctx.args || []).join(" "), 512);
      if (!result.ok) return result.reason === "too_long"
        ? "Deskripsyon an pa dwe depase 512 karaktè."
        : "Itilizasyon: .setgdesc nouvo_deskripsyon_an";
      await ctx.sock.groupUpdateDescription(ctx.chatId, result.value);
      return "Deskripsyon gwoup la chanje avèk siksè.";
    }
  });
  registerCommand({
    name:"setgpp",
    description:"Chanje foto gwoup WhatsApp la lè ou reponn yon foto oswa sticker (admin sèlman).",
    platforms:["whatsapp"],
    permission:"admin",
    execute:updateGroupPhoto
  });
}

module.exports = {
  MAX_IMAGE_BYTES,
  validateGroupText,
  isBotGroupAdmin,
  requireGroupAdminContext,
  registerGroupManagementCommands
};
