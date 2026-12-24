"use strict";

const MAX_TEXT_LENGTH = 80;
const COLORS = Object.freeze({
  white:{ fill:"#ffffff", stroke:"#202020" },
  gold:{ fill:"#f6c453", stroke:"#5b3510" },
  neon:{ fill:"#7df9ff", stroke:"#5427ff" },
  pink:{ fill:"#ff75bd", stroke:"#70204c" }
});

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;"
  })[char]);
}

function createTextSvg(value, style = "white") {
  const text = String(value || "").trim();
  if (!text) throw new Error("Ekri tèks ou apre kòmand lan.");
  if (text.length > MAX_TEXT_LENGTH) throw new Error("Tèks la pa dwe depase 80 karaktè.");
  const palette = COLORS[style] || COLORS.white;
  const safe = escapeXml(text);
  const fontSize = Math.max(24, Math.min(64, Math.floor(460 / Math.max(1, text.length * 0.56))));
  return Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">' +
    '<rect width="512" height="512" rx="36" fill="#171923"/>' +
    '<text x="256" y="256" text-anchor="middle" dominant-baseline="middle" ' +
    'font-family="DejaVu Sans,Arial,sans-serif" font-size="' + fontSize + '" font-weight="700" ' +
    'fill="' + palette.fill + '" stroke="' + palette.stroke + '" stroke-width="2" paint-order="stroke">' +
    safe + '</text></svg>',
    "utf8"
  );
}

async function renderText(ctx, args, { sticker = false, sharp = require("sharp") } = {}) {
  const values = Array.isArray(args) ? args.map(value => String(value)) : [];
  const last = values.at(-1)?.toLowerCase();
  const hasStyle = !sticker && Object.hasOwn(COLORS, last);
  const style = hasStyle ? last : "white";
  const text = (hasStyle ? values.slice(0, -1) : values).join(" ").trim();
  if (!text) return sticker
    ? "Itilizasyon: .attp tèks_ou"
    : "Itilizasyon: .textmaker tèks_ou [white|gold|neon|pink]";
  let svg;
  try { svg = createTextSvg(text, style); }
  catch (error) { return error.message; }
  const pipeline = sharp(svg, { limitInputPixels:512 * 512 });
  const output = sticker
    ? await pipeline.webp({ quality:82 }).toBuffer()
    : await pipeline.png().toBuffer();
  if (!Buffer.isBuffer(output) || !output.length || output.length > 1024 * 1024) {
    return "NOVARA pa t kapab prepare imaj la. Eseye yon tèks ki pi kout.";
  }
  if (sticker) {
    await ctx.sock.sendMessage(ctx.chatId, { sticker:output }, { quoted:ctx.message });
  } else {
    await ctx.sock.sendMessage(ctx.chatId, { image:output, caption:"✨ Kreye pa NOVARA" }, { quoted:ctx.message });
  }
  return null;
}

function registerTextImageCommands(registerCommand) {
  registerCommand({
    name:"attp",
    description:"Kreye yon sticker tèks estatik WebP lokalman; pa mande API ekstèn.",
    platforms:["whatsapp"],
    execute:ctx => renderText(ctx, ctx.args, { sticker:true })
  });
  registerCommand({
    name:"textmaker",
    description:"Kreye yon imaj tèks lokalman; opsyon koulè white, gold, neon oswa pink.",
    platforms:["whatsapp"],
    execute:ctx => renderText(ctx, ctx.args)
  });
}

module.exports = { escapeXml, createTextSvg, renderText, registerTextImageCommands, MAX_TEXT_LENGTH };
