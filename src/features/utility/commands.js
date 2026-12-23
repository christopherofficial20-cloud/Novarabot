"use strict";
const { registerCommand } = require("../../core/command-registry");
const { registerSettingsCommand } = require("./settings");

async function defineWord(word, { fetchImpl = fetch } = {}) {
  const term = String(word || "").trim();
  if (!term) return "Itilizasyon: .define mo_anglè";
  if (term.length > 60 || !/^[a-zA-Z][a-zA-Z' -]*$/.test(term)) return "Mete yon sèl mo oswa yon ekspresyon kout ki gen lèt sèlman.";
  const endpoint = "https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(term);
  const response = await fetchImpl(endpoint, { headers:{Accept:"application/json"}, signal:AbortSignal.timeout(10000) });
  if (response.status === 404) return "Mwen pa jwenn definisyon pou mo sa a.";
  if (!response.ok) throw new Error("Diksyonè a pa disponib kounye a.");
  const entries = await response.json();
  const entry = entries?.[0];
  if (!entry) return "Mwen pa jwenn definisyon pou mo sa a.";
  const meanings = (entry.meanings || []).slice(0, 2).map(item => {
    const definitions = (item.definitions || []).slice(0, 2).map(def => "• " + String(def.definition || "").slice(0, 280));
    return (item.partOfSpeech ? item.partOfSpeech + ":\n" : "") + definitions.join("\n");
  }).filter(Boolean);
  if (!meanings.length) return "Mwen pa jwenn definisyon pou mo sa a.";
  return "📖 " + String(entry.word || term) + "\n" + meanings.join("\n\n");
}
async function weather(city) {
  if (!city) return "Itilizasyon: .weather non_vil";
  const geoUrl = "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(city) + "&count=1&language=fr&format=json";
  const geo = await fetch(geoUrl, { signal: AbortSignal.timeout(10000) });
  if (!geo.ok) throw new Error("Sèvis meteyo a pa disponib kounye a.");
  const location = (await geo.json()).results?.[0];
  if (!location) return "Mwen pa jwenn vil sa a.";
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + location.latitude + "&longitude=" + location.longitude + "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&timezone=auto";
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Pa kapab jwenn meteyo a.");
  const current = (await response.json()).current;
  const labels = {0:"Syèl klè",1:"Prèske klè",2:"Pasyèlman nyaje",3:"Nyaje",45:"Bwouya",48:"Bwouya ak jèl",51:"Ti farinay",53:"Farinay",55:"Gwo farinay",61:"Ti lapli",63:"Lapli",65:"Gwo lapli",71:"Ti nèj",73:"Nèj",75:"Gwo nèj",80:"Ti avès",81:"Avès",82:"Gwo avès",95:"Tanpèt"};
  return "🌦️ Meteyo — " + location.name + ", " + location.country + "\n" + (labels[current.weather_code] || "Kondisyon varyab") + "\nTanperati: " + current.temperature_2m + "°C (santi tankou " + current.apparent_temperature + "°C)\nImidite: " + current.relative_humidity_2m + "%\nVan: " + current.wind_speed_10m + " km/h\nPresipitasyon: " + current.precipitation + " mm";
}
async function anime(title) {
  if (!title) return "Itilizasyon: .anime tit_anime";
  const response = await fetch("https://api.jikan.moe/v4/anime?q=" + encodeURIComponent(title) + "&limit=3", { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Rechèch anime a pa disponib kounye a.");
  const items = (await response.json()).data || [];
  if (!items.length) return "Mwen pa jwenn anime sa a.";
  return items.map((a,i) => (i+1)+". " + a.title + (a.title_english ? " / "+a.title_english : "") + "\nNòt: " + (a.score ?? "N/A") + " | Epizòd: " + (a.episodes ?? "N/A") + "\n" + (a.url || "")).join("\n\n");
}
async function translate(args) {
  const [language, ...words] = args || [];
  const text = words.join(" ");
  if (!language || !text) return "Itilizasyon: .translate lang_destinasyon tèks";
  const endpoint = process.env.TRANSLATE_API_URL;
  if (!endpoint) return "Tradiksyon poko aktive. Mete TRANSLATE_API_URL (endpoint LibreTranslate ou kontwole) nan anviwònman sèvè a.";
  const response = await fetch(endpoint, { method:"POST", headers:{"Content-Type":"application/json", ...(process.env.TRANSLATE_API_KEY ? {"Authorization":"Bearer "+process.env.TRANSLATE_API_KEY} : {})}, body:JSON.stringify({ q:text, source:"auto", target:language, format:"text", ...(process.env.TRANSLATE_API_KEY ? {api_key:process.env.TRANSLATE_API_KEY} : {}) }), signal:AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Sèvis tradiksyon an pa reponn. Verifye endpoint ak kle API a.");
  const data = await response.json();
  if (!data.translatedText) throw new Error("Sèvis la pa retounen okenn tradiksyon.");
  return "🌐 Tradiksyon ("+language+"):\n"+data.translatedText;
}
async function joke() {
  const response = await fetch("https://icanhazdadjoke.com/", { headers:{Accept:"application/json"}, signal:AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Sèvis blag la pa disponib kounye a.");
  const data = await response.json();
  if (!data.joke) throw new Error("Pa gen blag ki disponib kounye a.");
  return "😄 " + data.joke;
}
async function github(query) {
  if (!query) return "Itilizasyon: .github non_itilizatè oswa .github owner/repo";
  const isRepo = query.includes("/");
  const endpoint = isRepo ? "https://api.github.com/repos/" : "https://api.github.com/users/";
  const response = await fetch(endpoint + query.split("/").map(encodeURIComponent).join("/"), {
    headers:{Accept:"application/vnd.github+json","User-Agent":"NOVARA-Bot"},
    signal:AbortSignal.timeout(10000)
  });
  if (!response.ok) {
    if (response.status === 404) return "Mwen pa jwenn pwofil oswa depo GitHub sa a.";
    throw new Error("GitHub pa disponib kounye a.");
  }
  const data = await response.json();
  if (isRepo) return "🐙 " + data.full_name + "\n⭐ Stars: " + data.stargazers_count + "\n🍴 Forks: " + data.forks_count + "\nLang: " + (data.language || "N/A") + "\n" + data.html_url;
  return "🐙 " + data.login + "\nNon: " + (data.name || "N/A") + "\nBio: " + (data.bio || "N/A") + "\nFollowers: " + data.followers + "\nRepo piblik: " + data.public_repos + "\n" + data.html_url;
}
function inspectUrl(value) {
  if (!value) return "Itilizasyon: .url https://egzanp.com";
  let parsed;
  try { parsed = new URL(value.startsWith("http://") || value.startsWith("https://") ? value : "https://" + value); }
  catch { return "URL sa a pa valab."; }
  if (!["http:","https:"].includes(parsed.protocol) || !parsed.hostname.includes(".")) return "Sèlman lyen HTTP/HTTPS valab ak non domèn ka itilize.";
  return "🔗 Lyen valab: " + parsed.toString();
}
async function lyrics(args) {
  const [artist, ...titleParts] = args || [];
  const title = titleParts.join(" ");
  if (!artist || !title) return "Itilizasyon: .lyrics non_atis tit_mizik";
  const response = await fetch("https://api.lyrics.ovh/v1/" + encodeURIComponent(artist) + "/" + encodeURIComponent(title), { signal:AbortSignal.timeout(12000) });
  if (response.status === 404) return "Mwen pa jwenn pawòl mizik sa a.";
  if (!response.ok) throw new Error("Sèvis lyrics la pa disponib kounye a.");
  const data = await response.json();
  if (!data.lyrics) return "Mwen pa jwenn pawòl mizik sa a.";
  const text = String(data.lyrics).trim();
  const preview = text.split(/\\s+/).slice(0,10).join(" ");
  return "🎵 Mwen jwenn yon rezilta pou " + artist + " / " + title + ".\nTi ekstrè (10 mo max): " + preview + (text.split(/\\s+/).length > 10 ? "…" : "");
}
function registerUtilityCommands() {
  registerSettingsCommand();
  registerCommand({ name:"define", aliases:["meaning"], description:"Jwenn definisyon yon mo anglè.", execute:ctx => defineWord(ctx.args.join(" ")) });\n  registerCommand({ name:"weather", aliases:["meteo"], description:"Gade meteyo aktyèl yon vil.", execute:ctx => weather(ctx.args.join(" ")) });
  registerCommand({ name:"anime", description:"Chèche anime ak nòt li.", execute:ctx => anime(ctx.args.join(" ")) });
  registerCommand({ name:"translate", aliases:["tr"], description:"Tradui tèks ak yon sèvis LibreTranslate konfigire.", execute:ctx => translate(ctx.args) });
  registerCommand({ name:"joke", description:"Jwenn yon blag.", execute:() => joke() });
  registerCommand({ name:"github", description:"Chèche yon pwofil oswa depo GitHub piblik.", execute:ctx => github(ctx.args.join("")) });
  registerCommand({ name:"url", description:"Verifye fòma yon lyen HTTP/HTTPS.", execute:ctx => inspectUrl(ctx.args.join(" ")) });
  registerCommand({ name:"lyrics", description:"Chèche pawòl yon mizik.", execute:ctx => lyrics(ctx.args) });
}
module.exports = { registerUtilityCommands, defineWord, weather, anime, translate, joke, github, inspectUrl, lyrics };
