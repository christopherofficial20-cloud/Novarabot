"use strict";

const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 1024 * 1024;
const MAX_INPUT_PIXELS = 40_000_000;

function imageSource(ctx) {
  const current = ctx.message?.message || {};
  if (current.imageMessage) return ctx.message;

  const quoted = ctx.quotedMessage || {};
  if (quoted.imageMessage && ctx.repliedMessageId) {
    return {
      key: {
        remoteJid: ctx.chatId,
        id: ctx.repliedMessageId,
        participant: ctx.repliedParticipant || undefined
      },
      message: quoted
    };
  }
  return null;
}

async function sendSticker(ctx, deps = {}) {
  const source = imageSource(ctx);
  if (!source) return "Voye yon imaj ak .sticker, oswa reponn yon imaj ak .sticker.";
  const image = source.message?.imageMessage;
  const declaredSize = Number(image?.fileLength || 0);
  if (declaredSize > MAX_INPUT_BYTES) {
    return "Imaj la twò gwo. Limit la se 8 MB.";
  }

  const download = deps.downloadMediaMessage || require("@whiskeysockets/baileys").downloadMediaMessage;
  const sharpFactory = deps.sharp || require("sharp");
  let input;
  try {
    input = await download(source, "buffer", {}, {
      logger: ctx.sock?.logger,
      reuploadRequest: ctx.sock?.updateMediaMessage
    });
    if (!Buffer.isBuffer(input) || input.length === 0) {
      return "Mwen pa kapab li imaj sa a. Eseye voye li ankò.";
    }
    if (input.length > MAX_INPUT_BYTES) {
      return "Imaj la twò gwo. Limit la se 8 MB.";
    }

    const output = await sharpFactory(input, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 80, effort: 4 })
      .toBuffer();

    if (!output?.length || output.length > MAX_OUTPUT_BYTES) {
      return "Sticker la depase limit 1 MB. Eseye yon imaj ki pi lejè.";
    }
    await ctx.sock.sendMessage(ctx.chatId, { sticker: output }, { quoted: ctx.message });
    return null;
  } catch (error) {
    if (error?.message?.toLowerCase().includes("unsupported")) {
      return "Fòma imaj sa a pa sipòte. Eseye JPG, PNG oswa WebP.";
    }
    throw new Error("NOVARA pa t kapab kreye sticker la. Eseye yon lòt imaj.");
  } finally {
    input = null;
  }
}

module.exports = { sendSticker, imageSource, MAX_INPUT_BYTES, MAX_OUTPUT_BYTES };
