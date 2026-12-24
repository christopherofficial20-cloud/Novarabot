"use strict";

const { imageSource, MAX_INPUT_BYTES, MAX_INPUT_PIXELS } = require("./sticker");

async function blurImage(ctx, deps = {}) {
  const source = imageSource(ctx);
  if (!source) return "Voye yon imaj ak .img-blur, oswa reponn yon imaj ak .img-blur.";
  const declaredSize = Number(source.message?.imageMessage?.fileLength || 0);
  if (declaredSize > MAX_INPUT_BYTES) return "Imaj la twò gwo. Limit la se 8 MB.";
  const download = deps.downloadMediaMessage || require("@whiskeysockets/baileys").downloadMediaMessage;
  const sharpFactory = deps.sharp || require("sharp");
  const input = await download(source, "buffer", {}, {
    logger:ctx.sock?.logger,
    reuploadRequest:ctx.sock?.updateMediaMessage
  });
  if (!Buffer.isBuffer(input) || input.length === 0) return "Mwen pa kapab li imaj sa a. Eseye voye li ankò.";
  if (input.length > MAX_INPUT_BYTES) return "Imaj la twò gwo. Limit la se 8 MB.";
  const output = await sharpFactory(input, { limitInputPixels:MAX_INPUT_PIXELS })
    .rotate()
    .resize(800, 800, { fit:"inside", withoutEnlargement:true })
    .blur(10)
    .jpeg({ quality:80 })
    .toBuffer();
  if (!Buffer.isBuffer(output) || output.length === 0 || output.length > MAX_INPUT_BYTES) {
    return "NOVARA pa t kapab prepare imaj la. Eseye yon lòt imaj.";
  }
  await ctx.sock.sendMessage(ctx.chatId, {
    image:output,
    caption:"🌫️ Imaj la vin flou."
  }, { quoted:ctx.message });
  return null;
}

function registerBlurCommand(registerCommand) {
  registerCommand({
    name:"img-blur",
    aliases:["blur"],
    description:"Fè yon imaj vin flou; voye oswa reponn yon imaj.",
    platforms:["whatsapp"],
    execute:ctx => blurImage(ctx)
  });
}

module.exports = { blurImage, registerBlurCommand };
