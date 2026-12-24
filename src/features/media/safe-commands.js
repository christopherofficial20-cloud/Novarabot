"use strict";

const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const sharp = require("sharp");
const { sendSocialDownload } = require("./social-download");
const { sendTikTok } = require("./tiktok");
const { sendNews, SOURCES } = require("./news");

const MAX_STICKER_BYTES = 8 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

function quotedStickerSource(ctx) {
  const quoted = ctx.message?.message?.extendedTextMessage?.contextInfo;
  if (!quoted?.quotedMessage?.stickerMessage || !quoted.stanzaId) return null;
  return {
    key: {
      remoteJid: ctx.chatId,
      id: quoted.stanzaId,
      participant: quoted.participant || undefined
    },
    message: quoted.quotedMessage
  };
}

async function convertSticker(ctx, { crop = false, download = downloadMediaMessage, sharpFactory = sharp } = {}) {
  const source = quotedStickerSource(ctx);
  if (!source) return crop
    ? "Reponn dirèkteman sou yon sticker ak .stickercrop."
    : "Reponn dirèkteman sou yon sticker ak .simage.";
  const declared = Number(source.message.stickerMessage.fileLength || 0);
  if (declared > MAX_STICKER_BYTES) return "Sticker la twò gwo. Limit la se 8 MB.";
  const input = await download(source, "buffer", {}, {
    logger: ctx.sock?.logger,
    reuploadRequest: ctx.sock?.updateMediaMessage
  });
  if (!Buffer.isBuffer(input) || !input.length || input.length > MAX_STICKER_BYTES) {
    return "Sticker la vid oswa li depase limit 8 MB.";
  }
  let pipeline = sharpFactory(input, { limitInputPixels: MAX_PIXELS, animated: false, pages: 1 }).rotate();
  if (crop) {
    const meta = await pipeline.metadata();
    if (!meta.width || !meta.height) return "NOVARA pa kapab li dimansyon sticker sa a.";
    const side = Math.min(meta.width, meta.height);
    pipeline = sharpFactory(input, { limitInputPixels: MAX_PIXELS, animated: false, pages: 1 })
      .extract({
        left: Math.floor((meta.width - side) / 2),
        top: Math.floor((meta.height - side) / 2),
        width: side,
        height: side
      });
  }
  const output = await pipeline.png().toBuffer();
  if (!Buffer.isBuffer(output) || !output.length || output.length > MAX_OUTPUT_BYTES) {
    return "Imaj rezilta a depase limit 8 MB.";
  }
  await ctx.sock.sendMessage(ctx.chatId, {
    image: output,
    caption: crop ? "✂️ Sticker koupe an PNG." : "🖼️ Sticker konvèti an PNG."
  }, { quoted: ctx.message });
  return null;
}

async function clearOwnReply(ctx) {
  const sent = await ctx.sock.sendMessage(ctx.chatId, { text: "🧹 .clear efase sèlman mesaj konfimasyon NOVARA sa a; li pa efase istwa chat la." }, { quoted: ctx.message });
  if (sent?.key) {
    await ctx.sock.sendMessage(ctx.chatId, { delete: sent.key });
  }
  return null;
}


async function unavailableImageProvider(ctx, command) {
  return "Kòmand ." + command + " la poko disponib: NOVARA poko gen yon founisè imaj verifye ki konfigire. Ansyen sèvis la dezaktive pou pwoteje done ak lyen ou yo.";
}

function registerUnavailableMediaCommands(registerCommand) {
  for (const name of ["remini", "removebg"]) {
    registerCommand({
      name,
      description: "Fonksyon imaj la rete dezaktive jiskaske yon founisè verifye konfigire.",
      platforms: ["whatsapp"],
      execute: ctx => unavailableImageProvider(ctx, name)
    });
  }
}

async function refuseSessionClear() {
  return "⛔ .clearsession dezaktive: kòmand sa a pa gen dwa efase, reset oswa modifye sesyon WhatsApp. Itilize rekoneksyon ki konsève done yo sèlman.";
}

async function unavailableTempCleanup() {
  return "🧹 .cleartmp poko aktive: NOVARA pa gen yon anyè tanporè dedye ki verifye. Pa gen fichye oswa done ki efase.";
}

async function unavailableImagine() {
  return "🎨 .imagine poko disponib: yon founisè imaj verifye poko konfigire. Pa gen okenn sèvis ekstèn ki rele.";
}

async function miscHelp() {
  return "ℹ️ .misc — Èd NOVARA\nSèvi ak .menu oswa .help pou lis kòmand ki disponib. Kòmand sa a pa modifye done oswa sesyon.";
}

async function safeUpdateStatus(ctx = {}) {
  const topic = String(ctx.args?.join(" ") || "").trim().toLowerCase();
  const help = [
    "📰 .update — Sant enfòmasyon NOVARA",
    "Kòmand sa a bay gid ak eksplikasyon; li pa modifye NOVARA, fichye, bazdone, konfigirasyon oswa sesyon.",
    "",
    "Sijè ou ka mande:",
    "• .update news [mo kle] — chèche nouvèl aktyèl nan flux piblik",
    "• .update radio — tcheke sous radyo ak televizyon ki disponib",
    "• .update sources — montre sit medya NOVARA siveye",
    "• .update technology — AI, aplikasyon, lojisyèl, gadjèt ak syans",
    "• .update AI — entèlijans atifisyèl ak zouti AI",
    "• .update cybersecurity — sekirite dijital, fwod ak pwoteksyon kont kont",
    "• .update business — biznis, startup ak inovasyon",
    "• .update finance — teknoloji finansye ak peman dijital",
    "• .update github — gid GitHub ak devlopman lojisyèl",
    "• .update tutorial [sijè] — mande yon eksplikasyon etap pa etap",
    "",
    "Egzanp: .update AI tools, .update latest technology topics, .update tutorial GitHub",
    "Nòt: .update li flux RSS/Atom piblik sou sit medya yo; si yon sit pa bay flux piblik oswa li pa reponn, NOVARA ap di sa klèman."
  ].join("\n");
  const guides = {
    news: "📰 NEWS — Sèvi ak .update news Haiti, .update news technology oswa .update news business pou chèche atik piblik.",
    technology: "💻 TECHNOLOGY — Sijè: AI, aplikasyon mobil, lojisyèl, gadjèt, cloud, robotics, cybersecurity, syans ak inovasyon. Ajoute mo kle apre .update technology pou chèche nouvèl.",
    ai: "🤖 AI — Mwen ka eksplike zouti AI, modèl, automatisation, chatbot, jenerasyon imaj/videyo, itilizasyon biznis ak risk sekirite. Di non zouti a oswa objektif ou. Sa a se gid enfòmatif, pa yon feed nouvèl an dirèk.",
    cybersecurity: "🛡️ CYBERSECURITY — Gid sou phishing, modpas, 2FA, pwoteksyon kont, vi prive, sekirite aplikasyon ak bon pratik. Pa voye modpas, kòd OTP oswa kle API nan chat.",
    business: "📈 BUSINESS — Gid sou startup, modèl biznis dijital, e-commerce, teknoloji pou antrepriz, maketing ak inovasyon.",
    finance: "💳 FINANCE TECH — Gid sou fintech, peman dijital, bous elektwonik, kat vityèl, blockchain ak sekirite tranzaksyon. Sa pa bay done kont pèsonèl ni pri mache an dirèk.",
    github: "🐙 GITHUB — Gid sou repository, branch, commit, pull request, Actions, CI/CD ak koreksyon erè. .update la sèlman eksplike; li pa fè okenn chanjman nan GitHub.",
    tutorial: "📚 TUTORIAL — Bay yon sijè apre kòmand lan, pa egzanp: .update tutorial create a website oswa .update tutorial GitHub Actions. M ap montre etap yo san m pa egzekite yo."
  };
  if (!topic || ["help", "menu", "status"].includes(topic)) return help;
  const parts = topic.split(/\s+/);
  const key = parts[0];
  if (["news", "radio", "haiti", "ayiti", "tnh", "rtnh"].includes(key)) {
    return sendNews({ args:parts.slice(1), fetchImpl:ctx.fetchImpl });
  }
  if (["sources", "source"].includes(key)) {
    return "🌐 Sous piblik NOVARA\\n" + SOURCES.map(source => "• " + source.name + " — " + source.homepage).join("\\n") + "\\n\\nNOVARA itilize RSS/Atom lè sit la pibliye yo; li pa kontoune login oswa paywall.";
  }
  if (["technology", "ai", "cybersecurity", "business", "finance"].includes(key) && parts.length > 1) {
    return sendNews({ args:parts.slice(1), fetchImpl:ctx.fetchImpl });
  }
  return guides[key] || sendNews({ args:parts, fetchImpl:ctx.fetchImpl });
}

function registerSafeAdminMediaCommands(registerCommand) {
  registerCommand({ name:"clearsession", description:"Bloke efasman sesyon WhatsApp pou pwoteje koneksyon ak done.", platforms:["whatsapp"], permission:"owner", execute:refuseSessionClear });
  registerCommand({ name:"cleartmp", description:"Netwayaj tanporè rete dezaktive jiskaske anyè app dedye verifye.", platforms:["whatsapp"], permission:"owner", execute:unavailableTempCleanup });
  registerCommand({ name:"imagine", description:"Jenerasyon imaj rete dezaktive jiskaske yon founisè verifye konfigire.", platforms:["whatsapp"], execute:unavailableImagine });
  registerCommand({ name:"misc", description:"Bay èd jeneral sou kòmand NOVARA.", platforms:["whatsapp"], execute:miscHelp });
  registerCommand({ name:"update", description:"Bay gid sou nouvèl, teknoloji ak lòt sijè; pa modifye NOVARA.", platforms:["whatsapp"], permission:"owner", execute:safeUpdateStatus });
}

async function pairViaDashboard() {
  return "🔐 .pair pa jenere ni pa chanje kòd koneksyon nan chat. Pou konekte yon nouvo aparèy, sèvi ak dashboard prive NOVARA a ak pwosesis pairing ki deja pwoteje a. Sesyon ki egziste yo rete entak.";
}

async function unavailableSora() {
  return "🎬 .sora poko disponib: pa gen founisè videyo Sora verifye ki konekte. Pa gen okenn kle oswa sèvis ki itilize.";
}

async function unavailableSpotify() {
  return "🎧 .spotify poko disponib: pa gen entegrasyon Spotify verifye ki konfigire. Itilize .song pou preview mizik Deezer ki disponib la.";
}

function registerSafeStreamingCommands(registerCommand) {
  registerCommand({ name:"pair", description:"Montre pwosesis pairing sekirize atravè dashboard prive NOVARA.", platforms:["whatsapp"], permission:"owner", execute:pairViaDashboard });
  registerCommand({ name:"sora", description:"Jenerasyon videyo rete dezaktive jiskaske yon founisè verifye konfigire.", platforms:["whatsapp"], execute:unavailableSora });
  registerCommand({ name:"spotify", description:"Spotify rete dezaktive jiskaske yon entegrasyon verifye konfigire.", platforms:["whatsapp"], execute:unavailableSpotify });
}

async function unavailableScreenshot(ctx) {
  const input = String(ctx.args?.[0] || "").trim();
  if (!input) return "Itilizasyon: .ss https://egzanp.com — fonksyon screenshot la poko aktive paske yon sèvis verifye ki pwoteje kont SSRF poko konfigire.";
  return "📷 .ss poko disponib: NOVARA poko gen yon sèvis screenshot verifye ki bloke aksè nan rezo prive, localhost ak metadata cloud. Pa gen URL ekstèn ki te rele.";
}

async function unavailableTelegramStickers() {
  return "📦 .stickertelegram poko disponib: pa gen bot Telegram verifye oswa token sekirize konfigire. Ansyen token ki te nan kòd legacy a pa itilize. Pa gen sticker ki telechaje.";
}

async function safeSudoStatus(ctx) {
  if (!ctx.isOwner) return "⛔ Se sèlman owner NOVARA ki ka itilize .sudo.";
  return "🔐 .sudo rete nan mòd sekirite: pa gen lis sudo verifye ni depo pèmisyon aktif nan sistèm aktyèl la. Ajoute/retire privilèj dezaktive pou evite bay aksè san otorizasyon.";
}

async function unavailableTts(ctx) {
  const input = String(ctx.args?.join(" ") || "").trim();
  if (!input) return "Itilizasyon: .tts tèks_ou_vle_li";
  if (input.length > 500) return "Tèks .tts la twò long. Limit sekirite a se 500 karaktè.";
  return "🔊 .tts poko disponib: pa gen founisè TTS verifye ki konfigire. Pa gen fichye tanporè ki kreye.";
}

async function unavailableTwitter(ctx) {
  const input = String(ctx.args?.[0] || "").trim();
  if (!input) return "Itilizasyon: .twitter https://x.com/... — telechajman an poko aktive jiskaske yon founisè verifye konfigire.";
  let url;
  try { url = new URL(input); } catch { return "Mete yon lyen X/Twitter ki valab.";
  }
  if (url.protocol !== "https:" || !["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"].includes(url.hostname.toLowerCase())) {
    return "Mete yon lyen piblik https://x.com oswa https://twitter.com ki valab.";
  }
  return "🐦 .twitter poko disponib: NOVARA poko gen yon founisè telechajman X verifye. Ansyen API legacy yo dezaktive; pa gen lyen ekstèn ki te rele.";
}

async function sendSafeVideo(ctx) {
  const input = String(ctx.args?.join(" ") || "").trim();
  if (!input) return "Itilizasyon: .video lyen_piblik — sipò: TikTok, Instagram ak Facebook.";
  let url;
  try { url = new URL(input); } catch { return "Mete yon lyen videyo piblik ki valab."; }
  if (url.protocol !== "https:" || url.username || url.password) return "Mete yon lyen HTTPS piblik ki valab.";
  const host = url.hostname.toLowerCase();
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) return sendTikTok(ctx);
  if (["instagram.com", "www.instagram.com"].includes(host)) return sendSocialDownload(ctx, "instagram");
  if (["facebook.com", "www.facebook.com", "m.facebook.com", "fb.watch"].includes(host)) return sendSocialDownload(ctx, "facebook");
  return "Platfòm sa a poko sipòte nan .video. Kounye a NOVARA sipòte lyen piblik TikTok, Instagram ak Facebook sèlman; YouTube/X ak lòt sit yo pa aktive."; 
}

function registerSafeNextMediaCommands(registerCommand) {
  registerCommand({ name:"ss", aliases:["ssweb","screenshot"], description:"Screenshot rete dezaktive jiskaske yon sèvis verifye kont SSRF konfigire.", platforms:["whatsapp"], execute:unavailableScreenshot });
  registerCommand({ name:"stickertelegram", aliases:["tg"], description:"Enpòtasyon sticker Telegram rete dezaktive jiskaske entegrasyon verifye konfigire.", platforms:["whatsapp"], execute:unavailableTelegramStickers });
  registerCommand({ name:"sudo", description:"Montre estati sekirite privilèj sudo; pa bay privilèj.", platforms:["whatsapp"], permission:"owner", execute:safeSudoStatus });
  registerCommand({ name:"tts", description:"Tèks-an-vwa rete dezaktive jiskaske yon founisè verifye konfigire.", platforms:["whatsapp"], execute:unavailableTts });
  registerCommand({ name:"twitter", description:"Telechajman X/Twitter rete dezaktive jiskaske yon founisè verifye konfigire.", platforms:["whatsapp"], execute:unavailableTwitter });
  registerCommand({ name:"video", description:"Telechaje videyo piblik TikTok, Instagram oswa Facebook atravè entegrasyon verifye ki deja egziste.", platforms:["whatsapp"], execute:sendSafeVideo });
}

function registerSafeUtilityMediaCommands(registerCommand) {
  registerCommand({
    name: "clear",
    description: "Efase sèlman mesaj konfimasyon NOVARA a; pa efase mesaj chat.",
    platforms: ["whatsapp"],
    execute: clearOwnReply
  });
  registerCommand({
    name: "simage",
    description: "Konvèti sticker ou reponn lan an PNG.",
    platforms: ["whatsapp"],
    execute: ctx => convertSticker(ctx)
  });
  registerCommand({
    name: "stickercrop",
    description: "Koupe sticker ou reponn lan an kare epi voye PNG.",
    platforms: ["whatsapp"],
    execute: ctx => convertSticker(ctx, { crop: true })
  });
}

module.exports = { quotedStickerSource, convertSticker, clearOwnReply, unavailableImageProvider, registerUnavailableMediaCommands, registerSafeUtilityMediaCommands, refuseSessionClear, unavailableTempCleanup, unavailableImagine, miscHelp, registerSafeAdminMediaCommands, pairViaDashboard, unavailableSora, unavailableSpotify, registerSafeStreamingCommands, unavailableScreenshot, unavailableTelegramStickers, safeSudoStatus, unavailableTts, unavailableTwitter, registerSafeNextMediaCommands, safeUpdateStatus, sendSafeVideo };
