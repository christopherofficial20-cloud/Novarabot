"use strict";

const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const sharp = require("sharp");

const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const MAX_PACK_NAME = 64;

function quotedMediaSource(ctx, kinds) {
  const info = ctx.message?.message?.extendedTextMessage?.contextInfo
    || ctx.message?.message?.imageMessage?.contextInfo
    || ctx.message?.message?.videoMessage?.contextInfo;
  const quoted = ctx.quotedMessage || info?.quotedMessage;
  const stanzaId = ctx.repliedMessageId || info?.stanzaId;
  if (!quoted || !stanzaId || !kinds.some(kind => quoted[kind])) return null;
  return {
    key: {
      remoteJid: ctx.chatId,
      id: stanzaId,
      participant: ctx.repliedParticipant || info?.participant || undefined
    },
    message: quoted
  };
}

function makeStickerExif(packName) {
  const json = Buffer.from(JSON.stringify({
    "sticker-pack-id": require("node:crypto").randomBytes(16).toString("hex"),
    "sticker-pack-name": packName,
    "sticker-pack-publisher": "NOVARA",
    emojis: ["🤖"]
  }), "utf8");
  const header = Buffer.from([
    0x49,0x49,0x2a,0x00,0x08,0x00,0x00,0x00,0x01,0x00,
    0x41,0x57,0x07,0x00,0x00,0x00,0x00,0x00,0x16,0x00,0x00,0x00
  ]);
  header.writeUInt32LE(json.length, 14);
  return Buffer.concat([header, json]);
}

async function downloadQuoted(ctx, kinds, download) {
  const source = quotedMediaSource(ctx, kinds);
  if (!source) return { error: "Reponn dirèkteman sou yon imaj oswa sticker pou itilize kòmand sa a." };
  const media = kinds.map(kind => source.message[kind]).find(Boolean);
  const declared = Number(media?.fileLength || 0);
  if (declared > MAX_INPUT_BYTES) return { error: "Fichye a twò gwo. Limit la se 8 MB." };
  const input = await download(source, "buffer", {}, {
    logger: ctx.sock?.logger,
    reuploadRequest: ctx.sock?.updateMediaMessage
  });
  if (!Buffer.isBuffer(input) || !input.length || input.length > MAX_INPUT_BYTES) {
    return { error: "Mwen pa kapab li fichye a oswa li depase limit 8 MB." };
  }
  return { input };
}

async function takeSticker(ctx, deps = {}) {
  const download = deps.download || downloadMediaMessage;
  const sharpFactory = deps.sharp || sharp;
  const result = await downloadQuoted(ctx, ["stickerMessage"], download);
  if (result.error) return result.error;
  const packName = String(ctx.args?.join(" ") || "NOVARA")
    .replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_PACK_NAME) || "NOVARA";
  try {
    const output = await sharpFactory(result.input, { limitInputPixels: MAX_PIXELS, animated: false, pages: 1 })
      .rotate()
      .withMetadata({ exif: makeStickerExif(packName) })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
    if (!Buffer.isBuffer(output) || !output.length || output.length > MAX_OUTPUT_BYTES) {
      return "Sticker rezilta a depase limit 2 MB.";
    }
    await ctx.sock.sendMessage(ctx.chatId, { sticker: output }, { quoted: ctx.message });
    return null;
  } catch {
    return "NOVARA pa t kapab mete metadata sou sticker sa a. Eseye yon lòt sticker WebP.";
  }
}

async function setProfilePicture(ctx, deps = {}) {
  const download = deps.download || downloadMediaMessage;
  const sharpFactory = deps.sharp || sharp;
  const result = await downloadQuoted(ctx, ["imageMessage", "stickerMessage"], download);
  if (result.error) return result.error;
  const botJid = ctx.sock?.user?.id;
  if (!botJid || typeof ctx.sock?.updateProfilePicture !== "function") {
    return "Mizajou foto pwofil la pa disponib sou sesyon WhatsApp sa a.";
  }
  try {
    const output = await sharpFactory(result.input, { limitInputPixels: MAX_PIXELS, animated: false, pages: 1 })
      .rotate()
      .resize(640, 640, { fit: "cover", position: "attention" })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();
    if (!Buffer.isBuffer(output) || !output.length || output.length > MAX_OUTPUT_BYTES) {
      return "Foto a depase limit 2 MB apre konpresyon.";
    }
    await ctx.sock.updateProfilePicture(botJid, output);
    return "✅ Foto pwofil NOVARA mete ajou.";
  } catch {
    return "NOVARA pa t kapab mete foto pwofil la ajou. Verifye imaj la epi eseye ankò.";
  }
}

function registerStickerTools(registerCommand) {
  registerCommand({
    name: "take",
    description: "Reponn sou yon sticker pou mete non pack NOVARA sou li.",
    platforms: ["whatsapp"],
    execute: takeSticker
  });
  registerCommand({
    name: "setpp",
    description: "Chanje foto pwofil WhatsApp NOVARA (owner sèlman).",
    platforms: ["whatsapp"],
    permission: "owner",
    execute: setProfilePicture
  });
}

module.exports = {
  MAX_INPUT_BYTES, MAX_OUTPUT_BYTES, quotedMediaSource, makeStickerExif,
  takeSticker, setProfilePicture, registerStickerTools
};
