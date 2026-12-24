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

function registerSocialDownloadCommands(registerCommand) {
  for (const platform of ["instagram", "facebook"]) {
    registerCommand({
      name:platform,
      description:"Telechaje medya piblik " + platform + " avèk Cobalt API.",
      platforms:["whatsapp"],
      execute:ctx => sendSocialDownload(ctx, platform)
    });
  }
}

module.exports = { parseSocialUrl, getCobaltEndpoint, validateMediaUrl, mediaKind, requestCobalt, sendSocialDownload, registerSocialDownloadCommands };

test("Instagram sticker media URLs must use trusted Instagram CDN hosts", () => {
  const { validateInstagramMediaUrl } = require("./social-download");
  assert.ok(validateInstagramMediaUrl("https://scontent.cdninstagram.com/photo.jpg"));
  assert.ok(validateInstagramMediaUrl("https://cdn.example.fbcdn.net/photo.jpg"));
  assert.equal(validateInstagramMediaUrl("https://cdn.example/photo.jpg"), null);
  assert.equal(validateInstagramMediaUrl("http://scontent.cdninstagram.com/photo.jpg"), null);
});

test("registers igs and rejects missing provider configuration safely", async () => {
  const { registerSocialDownloadCommands } = require("./social-download");
  const registered = [];
  registerSocialDownloadCommands(command => registered.push(command));
  const igs = registered.find(command => command.name === "igs");
  assert.ok(igs);
  await assert.rejects(igs.execute({ args:["https://www.instagram.com/p/example/"] , sock:{}, chatId:"chat", message:{} }), /COBALT_API_URL/);
});
