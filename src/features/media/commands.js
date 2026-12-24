"use strict";
const { registerCommand } = require("../../core/command-registry");
const { registerNewsCommand } = require("./news");
const { registerPiesCommand } = require("./pies");
const { registerPlayCommand } = require("./play");
const { registerEmojiMixCommand } = require("./emojimix");
const { registerTikTokCommand } = require("./tiktok");
const { registerSocialDownloadCommands } = require("./social-download");
const { sendSticker } = require("./sticker");
const { registerBlurCommand } = require("./blur");
const { registerTextImageCommands } = require("./text-image");
const { registerSafeUtilityMediaCommands, registerUnavailableMediaCommands, registerSafeAdminMediaCommands, registerSafeStreamingCommands, registerSafeNextMediaCommands } = require("./safe-commands");

async function sendGif(ctx, query) {
  if (!query) return "Itilizasyon: .gif mo_ou_ap_chèche";
  const key = process.env.GIPHY_API_KEY;
  if (!key) return "Kòmand .gif la poko aktive. Administratè a dwe mete GIPHY_API_KEY nan anviwònman Railway/Render.";
  const endpoint = new URL("https://api.giphy.com/v1/gifs/search");
  endpoint.search = new URLSearchParams({ api_key:key, q:query, limit:"1", rating:"g", lang:"en" }).toString();
  const response = await fetch(endpoint, { signal:AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Sèvis GIF la pa disponib kounye a.");
  const data = await response.json();
  const item = data.data?.[0];
  const media = item?.images?.downsized_medium?.mp4 || item?.images?.original_mp4?.mp4;
  if (!media) return "Mwen pa jwenn GIF sa a. Eseye yon lòt mo.";
  const url = new URL(media);
  if (url.protocol !== "https:" || !url.hostname.endsWith("giphy.com")) {
    throw new Error("Founisè GIF la retounen yon lyen ki pa valab.");
  }
  await ctx.sock.sendMessage(ctx.chatId, { video:{ url:url.toString() }, gifPlayback:true, caption:"🎞️ " + query }, { quoted:ctx.message });
  return null;
}

async function sendMeme(ctx) {
  const response = await fetch("https://meme-api.com/gimme", { headers:{Accept:"application/json"}, signal:AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Sèvis meme la pa disponib kounye a.");
  const data = await response.json();
  if (data.nsfw || data.spoiler || !data.url) return "Mwen pa jwenn yon meme ki apwopriye kounye a.";
  const url = new URL(data.url);
  const allowedHosts = ["i.redd.it","preview.redd.it","i.imgur.com","i.imgflip.com","i.kym-cdn.com"];
  if (url.protocol !== "https:" || !allowedHosts.includes(url.hostname)) {
    throw new Error("Founisè meme la retounen yon lyen ki pa otorize.");
  }
  await ctx.sock.sendMessage(ctx.chatId, { image:{ url:url.toString() }, caption:"😂 " + String(data.title || "NOVARA Meme").slice(0,180) }, { quoted:ctx.message });
  return null;
}

function registerMediaCommands() {
  registerCommand({ name:"gif", description:"Chèche epi voye yon GIF. Bezwen GIPHY_API_KEY.", execute:ctx => sendGif(ctx, ctx.args.join(" ")) });
  registerCommand({ name:"meme", description:"Voye yon meme ki pa NSFW.", execute:sendMeme });
  const stickerCommand = { description:"Konvèti yon imaj an sticker WhatsApp WebP.", execute:sendSticker };
  registerCommand({ name:"sticker", ...stickerCommand });
  registerCommand({ name:"s", ...stickerCommand });
  registerCommand({ name:"sticker-alt", ...stickerCommand });
  registerBlurCommand(registerCommand);
  registerTextImageCommands(registerCommand);
  registerSafeUtilityMediaCommands(registerCommand);
  registerUnavailableMediaCommands(registerCommand);
  registerSafeAdminMediaCommands(registerCommand);
  registerSafeStreamingCommands(registerCommand);
  registerSafeNextMediaCommands(registerCommand);
  registerNewsCommand(registerCommand);
  registerPiesCommand(registerCommand);
  registerPlayCommand(registerCommand);
  registerEmojiMixCommand(registerCommand);
  registerTikTokCommand(registerCommand);
  registerSocialDownloadCommands(registerCommand);
}

module.exports = { registerMediaCommands, sendGif, sendMeme, sendSticker };
