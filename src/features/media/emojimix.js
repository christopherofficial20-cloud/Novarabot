"use strict";

const TENOR_ENDPOINT = "https://tenor.googleapis.com/v2/search";
const ALLOWED_MEDIA_HOSTS = new Set(["media.tenor.com", "c.tenor.com"]);
const MAX_STICKER_BYTES = 512 * 1024;

function parseEmojiPair(value) {
  const raw = String(value || "").trim();
  const parts = raw.split("+").map(part => part.trim());
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  if (parts.some(part => part.length > 16 || /[\u0000-\u001f]/.test(part))) return null;
  return parts;
}

async function fetchEmojiSticker({ input, apiKey = process.env.TENOR_API_KEY, clientKey = process.env.TENOR_CLIENT_KEY || "novara_bot", fetchImpl = fetch } = {}) {
  const pair = parseEmojiPair(input);
  if (!pair) return { error:"Itilizasyon: .emojimix 😎+🥰" };
  if (!apiKey) return { error:"Emoji mix poko aktive. Administratè a dwe mete TENOR_API_KEY nan anviwònman Railway/Render." };

  const endpoint = new URL(TENOR_ENDPOINT);
  endpoint.search = new URLSearchParams({
    key:apiKey,
    client_key:clientKey,
    q:pair[0] + "_" + pair[1],
    searchfilter:"sticker",
    media_filter:"tinywebp_transparent",
    contentfilter:"high",
    limit:"5"
  }).toString();

  const searchResponse = await fetchImpl(endpoint, { headers:{Accept:"application/json"}, signal:AbortSignal.timeout(12000) });
  if (!searchResponse.ok) throw new Error("Rechèch emoji a pa disponib kounye a.");
  const data = await searchResponse.json();
  const mediaUrl = data.results?.[0]?.media_formats?.tinywebp_transparent?.url ||
    data.results?.[0]?.media_formats?.webp_transparent?.url;
  if (!mediaUrl) return { error:"Mwen pa jwenn melanj emoji sa a. Eseye yon lòt pè emoji." };

  let parsedUrl;
  try { parsedUrl = new URL(mediaUrl); } catch { throw new Error("Tenor retounen yon lyen medya ki pa valab."); }
  if (parsedUrl.protocol !== "https:" || !ALLOWED_MEDIA_HOSTS.has(parsedUrl.hostname)) {
    throw new Error("Tenor retounen yon adrès medya ki pa otorize.");
  }

  const mediaResponse = await fetchImpl(parsedUrl, { signal:AbortSignal.timeout(12000) });
  if (!mediaResponse.ok) throw new Error("Telechajman sticker la echwe.");
  const contentType = String(mediaResponse.headers?.get?.("content-type") || "").toLowerCase();
  const declaredSize = Number(mediaResponse.headers?.get?.("content-length") || 0);
  if (!contentType.startsWith("image/webp")) throw new Error("Fòma sticker Tenor la pa WebP.");
  if (declaredSize > MAX_STICKER_BYTES) throw new Error("Sticker la twò gwo pou WhatsApp.");
  const buffer = Buffer.from(await mediaResponse.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_STICKER_BYTES) throw new Error("Gwosè sticker la pa valab.");
  return { buffer, pair };
}

async function sendEmojiMix(ctx) {
  const result = await fetchEmojiSticker({ input:(ctx.args || []).join(" ") });
  if (result.error) return result.error;
  await ctx.sock.sendMessage(ctx.chatId, { sticker:result.buffer }, { quoted:ctx.message });
  return null;
}

function registerEmojiMixCommand(registerCommand) {
  registerCommand({
    name:"emojimix",
    description:"Melanje de emoji epi voye rezilta a kòm sticker WhatsApp. Bezwen TENOR_API_KEY.",
    platforms:["whatsapp"],
    execute:sendEmojiMix
  });
}

module.exports = { TENOR_ENDPOINT, ALLOWED_MEDIA_HOSTS, MAX_STICKER_BYTES, parseEmojiPair, fetchEmojiSticker, sendEmojiMix, registerEmojiMixCommand };
