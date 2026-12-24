"use strict";

const ALLOWED = {
  instagram: ["instagram.com", "www.instagram.com"],
  facebook: ["facebook.com", "www.facebook.com", "m.facebook.com", "fb.watch"]
};

function parseSocialUrl(value, platform) {
  if (typeof value !== "string" || !value.trim() || !ALLOWED[platform]) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !ALLOWED[platform].includes(url.hostname.toLowerCase())) return null;
    return url.toString();
  } catch { return null; }
}

function getCobaltEndpoint(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const privateRailwayHttp = url.protocol === "http:" && url.hostname.endsWith(".railway.internal");
    if ((url.protocol !== "https:" && !privateRailwayHttp) || url.username || url.password || url.search || url.hash) return null;
    url.pathname = url.pathname.replace(/\/+$/, "") + "/";
    return url.toString();
  } catch { return null; }
}

function validateMediaUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch { return null; }
}

function mediaKind(item) {
  if (item?.type === "photo") return "image";
  if (item?.type === "gif") return "gif";
  if (item?.type === "video") return "video";
  const filename = String(item?.filename || item?.url || "").toLowerCase();
  return /\.(jpe?g|png|webp)(?:[?#]|$)/.test(filename) ? "image" : "video";
}

async function requestCobalt(url, { fetchImpl = fetch, env = process.env } = {}) {
  const endpoint = getCobaltEndpoint(env.COBALT_API_URL);
  if (!endpoint) throw new Error("Sèvis Instagram/Facebook poko konfigire. Administratè a dwe mete COBALT_API_URL nan Railway.");
  const headers = { "content-type":"application/json", accept:"application/json" };
  if (env.COBALT_API_KEY) headers.authorization = "Api-Key " + env.COBALT_API_KEY;
  const response = await fetchImpl(endpoint, {
    method:"POST", headers, body:JSON.stringify({ url, videoQuality:"720", filenameStyle:"basic" }),
    signal:AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error("Sèvis telechajman an pa disponib kounye a.");
  const payload = await response.json();
  if (payload?.status === "error") throw new Error("Mwen pa kapab jwenn medya sa a. Verifye si piblik.");
  if (payload?.status === "picker" && Array.isArray(payload.picker)) {
    const items = payload.picker.slice(0, 5).map(item => ({
      url:validateMediaUrl(item.url), type:item.type
    })).filter(item => item.url && ["photo","video","gif"].includes(item.type));
    if (items.length) return items;
  }
  if (["tunnel","redirect"].includes(payload?.status)) {
    const mediaUrl = validateMediaUrl(payload.url);
    if (mediaUrl) return [{ url:mediaUrl, filename:String(payload.filename || ""), type:null }];
  }
  throw new Error("Founisè a pa retounen yon fichye medya ki sipòte.");
}

async function sendSocialDownload(ctx, platform, { fetchImpl = fetch, env = process.env } = {}) {
  const input = (ctx.args || []).join(" ").trim();
  if (!input) return "Itilizasyon: ." + platform + " https://www." + platform + ".com/...";
  const sourceUrl = parseSocialUrl(input, platform);
  if (!sourceUrl) return "Mete yon lyen " + platform + " piblik ki valab.";
  const items = await requestCobalt(sourceUrl, { fetchImpl, env });
  for (const item of items) {
    const kind = mediaKind(item);
    const content = kind === "image" ? { image:{ url:item.url }, caption:"📥 " + platform } :
      { video:{ url:item.url }, gifPlayback:kind === "gif", caption:"📥 " + platform };
    await ctx.sock.sendMessage(ctx.chatId, content, { quoted:ctx.message });
  }
  return null;
}


const MAX_IGS_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_IGS_OUTPUT_BYTES = 1024 * 1024;
const IG_MEDIA_HOSTS = ["cdninstagram.com", "fbcdn.net"];

function validateInstagramMediaUrl(value) {
  const safe = validateMediaUrl(value);
  if (!safe) return null;
  const hostname = new URL(safe).hostname.toLowerCase();
  return IG_MEDIA_HOSTS.some(domain => hostname === domain || hostname.endsWith("." + domain)) ? safe : null;
}

async function sendInstagramSticker(ctx, { fetchImpl = fetch, env = process.env, sharpFactory } = {}) {
  const input = (ctx.args || []).join(" ").trim();
  if (!input) return "Itilizasyon: .igs https://www.instagram.com/p/... (lyen piblik sèlman)";
  const sourceUrl = parseSocialUrl(input, "instagram");
  if (!sourceUrl) return "Mete yon lyen Instagram piblik ki valab.";
  const items = await requestCobalt(sourceUrl, { fetchImpl, env });
  const photos = items.filter(item => item.type === "photo" || mediaKind(item) === "image").slice(0, 5);
  if (!photos.length) return "Lyen sa a pa gen foto ki ka tounen sticker. Videyo pa sipòte nan .igs pou kounye a.";
  const sharp = sharpFactory || require("sharp");
  let sent = 0;
  for (const item of photos) {
    const mediaUrl = validateInstagramMediaUrl(item.url);
    if (!mediaUrl) continue;
    const response = await fetchImpl(mediaUrl, { signal:AbortSignal.timeout(15000), headers:{accept:"image/*"} });
    if (!response.ok) continue;
    const contentType = String(response.headers?.get?.("content-type") || "").toLowerCase();
    const declared = Number(response.headers?.get?.("content-length") || 0);
    if (!contentType.startsWith("image/") || (declared && declared > MAX_IGS_INPUT_BYTES)) continue;
    const inputBuffer = Buffer.from(await response.arrayBuffer());
    if (!inputBuffer.length || inputBuffer.length > MAX_IGS_INPUT_BYTES) continue;
    const sticker = await sharp(inputBuffer, { limitInputPixels:40_000_000, animated:false, pages:1 })
      .rotate().resize(512, 512, { fit:"contain", background:{r:0,g:0,b:0,alpha:0} })
      .webp({ quality:80, effort:4 }).toBuffer();
    if (!sticker.length || sticker.length > MAX_IGS_OUTPUT_BYTES) continue;
    await ctx.sock.sendMessage(ctx.chatId, { sticker }, { quoted:ctx.message });
    sent++;
  }
  return sent ? null : "Mwen pa jwenn okenn foto Instagram ki satisfè limit sekirite NOVARA yo.";
}

function registerSocialDownloadCommands(registerCommand) {
  registerCommand({ name:"igs", description:"Konvèti foto Instagram piblik an sticker WhatsApp.", platforms:["whatsapp"], execute:ctx => sendInstagramSticker(ctx) });
  for (const platform of ["instagram", "facebook"]) {
    registerCommand({
      name:platform,
      description:"Telechaje medya piblik " + platform + " avèk Cobalt API.",
      platforms:["whatsapp"],
      execute:ctx => sendSocialDownload(ctx, platform)
    });
  }
}

module.exports = { parseSocialUrl, getCobaltEndpoint, validateMediaUrl, validateInstagramMediaUrl, mediaKind, requestCobalt, sendSocialDownload, sendInstagramSticker, registerSocialDownloadCommands };
