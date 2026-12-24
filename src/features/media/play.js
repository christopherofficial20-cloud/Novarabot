"use strict";

const API_URL = "https://api.deezer.com/search/track";
const ALLOWED_PREVIEW_HOSTS = new Set(["cdnt-preview.dzcdn.net"]);
const MAX_QUERY_LENGTH = 100;

function validateQuery(value) {
  const query = String(value || "").replace(/[\\u0000-\\u001f\\u007f]/g, " ").trim().replace(/\\s+/g, " ");
  if (!query || query.length > MAX_QUERY_LENGTH) return null;
  return query;
}

function validatePreviewUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Deezer retounen yon lyen preview ki pa valab."); }
  if (url.protocol !== "https:" || !ALLOWED_PREVIEW_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password) {
    throw new Error("Deezer retounen yon lyen odyo ki pa otorize.");
  }
  return url.toString();
}

async function searchTrack(query, { fetchImpl = fetch } = {}) {
  const safeQuery = validateQuery(query);
  if (!safeQuery) return { error:"Itilizasyon: .play non_mizik oswa atis. Rechèch la limite a 100 karaktè." };

  const endpoint = new URL(API_URL);
  endpoint.search = new URLSearchParams({ q:safeQuery, limit:"5", order:"RANKING" }).toString();
  const response = await fetchImpl(endpoint, {
    headers:{ Accept:"application/json" },
    redirect:"error",
    signal:AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("Rechèch mizik la pa disponib kounye a. Eseye ankò pita.");
  const declaredLength = Number(response.headers?.get?.("content-length") || 0);
  if (declaredLength > 256 * 1024) throw new Error("Repons sèvis mizik la twò gwo.");
  const payload = await response.json();
  if (payload?.error) throw new Error("Deezer pa disponib oswa li limite demann yo kounye a.");
  const tracks = Array.isArray(payload?.data) ? payload.data.slice(0, 5) : [];
  const results = tracks.map(track => {
    if (!track || !track.preview || !track.link || !track.title || !track.artist?.name) return null;
    let link;
    try {
      link = new URL(track.link);
      if (link.protocol !== "https:" || !["deezer.com","www.deezer.com"].includes(link.hostname)) return null;
    } catch { return null; }
    return {
      title:String(track.title).slice(0,120),
      artist:String(track.artist.name).slice(0,100),
      album:String(track.album?.title || "").slice(0,100),
      duration:Number.isFinite(Number(track.duration)) ? Number(track.duration) : 0,
      previewUrl:validatePreviewUrl(track.preview),
      trackUrl:link.toString()
    };
  }).filter(Boolean);
  return results.length ? { tracks:results } : { error:"Mwen pa jwenn yon preview mizik disponib pou rechèch sa a." };
}

async function sendPlay(ctx, options = {}) {
  const result = await searchTrack((ctx.args || []).join(" "), options);
  if (result.error) return result.error;
  const track = result.tracks[0];
  const caption = "🎵 " + track.title + " — " + track.artist +
    (track.album ? "\\n💿 " + track.album : "") +
    "\\n⏱️ Preview ofisyèl 30 segonn · Deezer" +
    "\\n🔗 " + track.trackUrl;
  await ctx.sock.sendMessage(ctx.chatId, {
    audio:{ url:track.previewUrl },
    mimetype:"audio/mpeg",
    ptt:false,
    fileName:"NOVARA-preview.mp3",
    caption
  }, { quoted:ctx.message });
  return null;
}

function registerPlayCommand(registerCommand) {
  registerCommand({
    name:"play",
    aliases:["song"],
    description:"Chèche yon mizik epi voye preview ofisyèl 30 segonn Deezer la; pa telechaje mizik konplè.",
    platforms:["whatsapp"],
    execute:sendPlay
  });
}

module.exports = { API_URL, ALLOWED_PREVIEW_HOSTS, validateQuery, validatePreviewUrl, searchTrack, sendPlay, registerPlayCommand };
