"use strict";

const API_URL = "https://commons.wikimedia.org/w/api.php";
const COUNTRIES = Object.freeze({
  india:"India", malaysia:"Malaysia", thailand:"Thailand", china:"China",
  indonesia:"Indonesia", japan:"Japan", korea:"South Korea", vietnam:"Vietnam"
});
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function countryName(value) {
  const key = String(value || "").trim().toLowerCase();
  return COUNTRIES[key] || null;
}

function validateMediaUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.hostname !== "upload.wikimedia.org") {
    throw new Error("Wikimedia retounen yon adrès imaj ki pa otorize.");
  }
  return url;
}

async function readBounded(response, maxBytes) {
  const declared = Number(response.headers?.get?.("content-length") || 0);
  if (declared > maxBytes) throw new Error("Imaj la twò gwo.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxBytes) throw new Error("Imaj la vid oswa li twò gwo.");
  return bytes;
}

async function fetchPiesImageBuffer(country, { fetchImpl = fetch } = {}) {
  const name = countryName(country);
  if (!name) throw new Error("Peyi sa a pa nan lis .pies la.");
  const endpoint = new URL(API_URL);
  endpoint.search = new URLSearchParams({
    action:"query", format:"json", generator:"search",
    gsrsearch:"filetype:bitmap " + name + " landscape",
    gsrnamespace:"6", gsrlimit:"8",
    prop:"imageinfo", iiprop:"url", iiurlwidth:"1200"
  }).toString();
  const apiResponse = await fetchImpl(endpoint, {
    headers:{ Accept:"application/json", "Api-User-Agent":"NOVARA/1.0 (WhatsApp media command)" },
    signal:AbortSignal.timeout(12000)
  });
  if (!apiResponse.ok) throw new Error("Wikimedia pa disponib kounye a.");
  const payload = await readBounded(apiResponse, 512 * 1024);
  let data;
  try { data = JSON.parse(payload.toString("utf8")); }
  catch { throw new Error("Wikimedia retounen done ki pa valab."); }
  const pages = Object.values(data.query?.pages || {});
  const mediaUrl = pages.map(page => page.imageinfo?.[0]?.thumburl || page.imageinfo?.[0]?.url).find(Boolean);
  if (!mediaUrl) throw new Error("Mwen pa jwenn imaj pou peyi sa a.");
  const safeUrl = validateMediaUrl(mediaUrl);
  const imageResponse = await fetchImpl(safeUrl, {
    headers:{ Accept:"image/jpeg,image/png,image/webp" },
    signal:AbortSignal.timeout(15000)
  });
  if (!imageResponse.ok) throw new Error("Imaj la pa disponib kounye a.");
  const type = String(imageResponse.headers?.get?.("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!["image/jpeg","image/png","image/webp"].includes(type)) throw new Error("Founisè a pa retounen yon imaj ki sipòte.");
  return { buffer:await readBounded(imageResponse, MAX_IMAGE_BYTES), mimeType:type, country:name };
}

async function sendPies(ctx) {
  const requested = (ctx.args || [])[0];
  if (!requested) return "Itilizasyon: .pies <country>\nPeyi: " + Object.keys(COUNTRIES).join(", ");
  if (!countryName(requested)) return "Peyi sa a pa sipòte. Chwazi: " + Object.keys(COUNTRIES).join(", ");
  const result = await fetchPiesImageBuffer(requested);
  await ctx.sock.sendMessage(ctx.chatId, {
    image:result.buffer,
    mimetype:result.mimeType,
    caption:"🌏 Peyi: " + result.country + "\nSous: Wikimedia Commons"
  }, { quoted:ctx.message });
  return null;
}

function registerPiesCommand(registerCommand) {
  registerCommand({
    name:"pies",
    description:"Voye yon imaj peyi atravè Wikimedia Commons; pa bezwen API key.",
    platforms:["whatsapp"],
    execute:sendPies
  });
}

module.exports = { API_URL, COUNTRIES, MAX_IMAGE_BYTES, countryName, validateMediaUrl, readBounded, fetchPiesImageBuffer, sendPies, registerPiesCommand };
