"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const sharp = require("sharp");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const { registerCommand } = require("../../core/command-registry");

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function bareJid(value) {
  return String(value || "").trim().replace(/:\\d+(?=@)/, "").toLowerCase();
}

function participantMatches(participant, candidates) {
  const ids = [participant?.id, participant?.jid, participant?.phoneNumber]
    .map(bareJid).filter(Boolean);
  return ids.some(id => candidates.includes(id));
}

async function requireGroupAdmins(ctx) {
  if (ctx.platform !== "whatsapp" || !ctx.isGroup || !String(ctx.chatId || "").endsWith("@g.us")) {
    throw new Error("Kòmand sa a disponib sèlman nan gwoup WhatsApp.");
  }
  const metadata = await ctx.sock.groupMetadata(ctx.chatId);
  const participants = metadata.participants || [];
  const senderIds = [ctx.senderId, ctx.sock.user?.id, ctx.sock.user?.lid]
    .filter(Boolean).map(bareJid);
  const botIds = [ctx.sock.user?.id, ctx.sock.user?.lid].filter(Boolean).map(bareJid);
  const senderIsAdmin = participants.some(p =>
    ["admin", "superadmin"].includes(p.admin) && participantMatches(p, senderIds)
  );
  const botIsAdmin = participants.some(p =>
    ["admin", "superadmin"].includes(p.admin) && participantMatches(p, botIds)
  );
  if (!senderIsAdmin) throw new Error("Se administratè gwoup la sèlman ki ka chanje paramèt sa yo.");
  if (!botIsAdmin) throw new Error("Mete NOVARA kòm administratè gwoup la anvan.");
  return metadata;
}

async function updateGroupDescription(ctx) {
  const description = String(ctx.text || "").trim();
  if (!description) return "Itilizasyon: .setgdesc <deskripsyon>";
  if (description.length > 2048) return "Deskripsyon an twò long (maksimòm 2048 karaktè).";
  await requireGroupAdmins(ctx);
  await ctx.sock.groupUpdateDescription(ctx.chatId, description);
  return "✅ Deskripsyon gwoup la mete ajou.";
}

async function updateGroupName(ctx) {
  const subject = String(ctx.text || "").trim();
  if (!subject) return "Itilizasyon: .setgname <nouvo non>";
  if (subject.length > 100) return "Non gwoup la twò long (maksimòm 100 karaktè).";
  await requireGroupAdmins(ctx);
  await ctx.sock.groupUpdateSubject(ctx.chatId, subject);
  return "✅ Non gwoup la mete ajou.";
}

async function collectImage(stream) {
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    total += chunk.length;
    if (total > MAX_IMAGE_BYTES) throw new Error("Imaj la depase limit 5 MB.");
    chunks.push(chunk);
  }
  if (!total) throw new Error("Imaj la vid oswa li pa disponib.");
  return Buffer.concat(chunks);
}

async function updateGroupPhoto(ctx) {
  const quoted = ctx.quotedMessage || {};
  const media = quoted.imageMessage || quoted.stickerMessage;
  if (!media) return "Reponn yon foto oswa sticker ak .setgpp pou chanje foto gwoup la.";
  await requireGroupAdmins(ctx);

  const mediaType = quoted.imageMessage ? "image" : "sticker";
  const stream = await downloadContentFromMessage(media, mediaType);
  const source = await collectImage(stream);
  const jpeg = await sharp(source, { limitInputPixels: 20_000_000 })
    .rotate().jpeg({ quality: 86, mozjpeg: true }).toBuffer();

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-group-photo-"));
  const imagePath = path.join(tempDir, randomUUID() + ".jpg");
  try {
    fs.writeFileSync(imagePath, jpeg, { mode: 0o600, flag: "wx" });
    await ctx.sock.updateProfilePicture(ctx.chatId, { url: imagePath });
    return "✅ Foto gwoup la mete ajou.";
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function registerGroupManageCommands() {
  registerCommand({
    name: "setgdesc",
    aliases: ["setgroupdesc"],
    description: "Chanje deskripsyon yon gwoup WhatsApp.",
    permission: "admin",
    platforms: ["whatsapp"],
    execute: updateGroupDescription
  });
  registerCommand({
    name: "setgname",
    aliases: ["setgroupsubject"],
    description: "Chanje non yon gwoup WhatsApp.",
    permission: "admin",
    platforms: ["whatsapp"],
    execute: updateGroupName
  });
  registerCommand({
    name: "setgpp",
    aliases: ["setgroupphoto"],
    description: "Chanje foto gwoup WhatsApp la lè w reponn yon foto oswa sticker.",
    permission: "admin",
    platforms: ["whatsapp"],
    execute: updateGroupPhoto
  });
}

module.exports = {
  registerGroupManageCommands,
  updateGroupDescription,
  updateGroupName,
  updateGroupPhoto,
  requireGroupAdmins
};
