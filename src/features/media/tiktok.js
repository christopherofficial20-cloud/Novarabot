"use strict";

const API_URL = "https://www.tikwm.com/api/";
const ALLOWED_MEDIA_HOSTS = ["tikwm.com", "tiktok.com"];

function parseTikTokUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    const allowed = host === "vm.tiktok.com" || host === "vt.tiktok.com" ||
      host === "tiktok.com" || host.endsWith(".tiktok.com");
    if (url.protocol !== "https:" || !allowed) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function validateMediaUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowed = ALLOWED_MEDIA_HOSTS.some(domain => host === domain || host.endsWith("." + domain));
    return url.protocol === "https:" && allowed ? url.toString() : null;
  } catch {
    return null;
  }
}

async function fetchTikTok(url, { fetchImpl = fetch } = {}) {
  const safeUrl = parseTikTokUrl(url);
  if (!safeUrl) throw new Error("Mete yon lyen TikTok piblik ki valab. Egzanp: https://www.tiktok.com/@user/video/123");
  const response = await fetchImpl(API_URL, {
    method:"POST",
    headers:{ "content-type":"application/json", accept:"application/json" },
    body:JSON.stringify({ url:safeUrl, hd:1 }),
    signal:AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error("Sèvis TikTok la pa disponib kounye a. Eseye ankò pita.");
  const payload = await response.json();
  if (payload?.code !== 0 || !payload?.data) throw new Error("Mwen pa kapab jwenn videyo sa a. Verifye si lyen an piblik.");
  const mediaUrl = validateMediaUrl(payload.data.hdplay || payload.data.play);
  if (!mediaUrl) throw new Error("Founisè a pa retounen yon lyen videyo ki an sekirite.");
  return {
    mediaUrl,
    title:String(payload.data.title || "TikTok video").slice(0,180),
    author:String(payload.data.author?.nickname || "").slice(0,80)
  };
}

async function sendTikTok(ctx, { fetchImpl = fetch } = {}) {
  const input = (ctx.args || []).join(" ").trim();
  if (!input) return "Itilizasyon: .tiktok https://www.tiktok.com/@user/video/...";
  const video = await fetchTikTok(input, { fetchImpl });
  await ctx.sock.sendMessage(ctx.chatId, {
    video:{ url:video.mediaUrl },
    caption:"🎵 " + video.title + (video.author ? "\n👤 " + video.author : "")
  }, { quoted:ctx.message });
  return null;
}

function registerTikTokCommand(registerCommand) {
  registerCommand({
    name:"tiktok",
    aliases:["tt"],
    description:"Voye yon videyo TikTok piblik nan chat la.",
    platforms:["whatsapp"],
    execute:sendTikTok
  });
}

module.exports = { API_URL, parseTikTokUrl, validateMediaUrl, fetchTikTok, sendTikTok, registerTikTokCommand };
