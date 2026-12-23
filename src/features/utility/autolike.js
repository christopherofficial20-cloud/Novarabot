"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const file = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "autolike.json");
const reacted = new Set();
const MAX_RECENT = 2000;
const ALLOWED_EMOJIS = ["🔥","😹","🙌🏽","👀","🫥","😎","📞","🎁","🎉","📍","🩷","❤️‍🔥","☑️","🔇","🇺🇸","🇭🇹"];

function normalizeContacts(input) {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.map(value => String(value).trim().replace(/\D/g, "")).filter(value => /^[1-9]\d{7,14}$/.test(value)).map(value => value + "@s.whatsapp.net"))];
}
function readConfig() {
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return {
      status: value.status === true,
      message: value.message === true,
      emoji: ALLOWED_EMOJIS.includes(value.emoji) ? value.emoji : "🔥",
      scope: value.scope === "selected" ? "selected" : "all",
      contacts: normalizeContacts(value.contacts)
    };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] autolike config:", error.message);
    return { status:false, message:false, emoji:"🔥", scope:"all", contacts:[] };
  }
}
function getAutoLikeConfig() { return readConfig(); }
function setAutoLikeConfig(next) {
  const current = readConfig();
  const value = {
    status: next.status ?? current.status,
    message: next.message ?? current.message,
    emoji: next.emoji ?? current.emoji,
    scope: next.scope ?? current.scope,
    contacts: next.contacts === undefined ? current.contacts : normalizeContacts(next.contacts)
  };
  if (!ALLOWED_EMOJIS.includes(value.emoji)) throw new Error("Emoji Auto Like pa nan lis otorize a.");
  if (!["all","selected"].includes(value.scope)) throw new Error("Chwazi all oswa selected.");
  if (value.scope === "selected" && value.contacts.length === 0) throw new Error("Ajoute omwen yon nimewo kontak pou mòd selected.");
  fs.mkdirSync(path.dirname(file), { recursive:true });
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), { mode:0o600 });
  fs.renameSync(temp, file);
  return readConfig();
}
function isAllowedContact(jid, config) {
  return config.scope === "all" || config.contacts.includes(String(jid || ""));
}
function remember(key) {
  if (reacted.has(key)) return false;
  reacted.add(key);
  if (reacted.size > MAX_RECENT) reacted.delete(reacted.values().next().value);
  return true;
}
async function handleAutoLike(sock, message) {
  const key = message?.key;
  const chatId = key?.remoteJid;
  if (!key?.id || !chatId || key.fromMe) return false;
  const config = readConfig();
  try {
    if (chatId === "status@broadcast") {
      if (!config.status) return false;
      const sender = key.participant || key.remoteJid;
      if (!isAllowedContact(sender, config)) return false;
      const dedupeKey = "status:" + key.id + ":" + sender;
      if (!remember(dedupeKey)) return false;
      await sock.relayMessage("status@broadcast", {
        reactionMessage: {
          key:{ remoteJid:"status@broadcast", id:key.id, participant:sender, fromMe:false },
          text:config.emoji
        }
      }, { messageId:key.id, statusJidList:[sender] });
      return true;
    }
    if (!config.message || chatId.endsWith("@g.us") || chatId.endsWith("@broadcast")) return false;
    if (!isAllowedContact(chatId, config)) return false;
    const dedupeKey = "message:" + chatId + ":" + key.id;
    if (!remember(dedupeKey)) return false;
    await sock.sendMessage(chatId, { react:{ text:config.emoji, key } });
    return true;
  } catch (error) {
    console.error("[NOVARA] automatic reaction failed:", error?.message || error);
    return false;
  }
}
function registerAutoLikeCommand() {
  registerCommand({
    name:"autolike",
    description:"Jere Auto Like Status ak mesaj prive: tout kontak oswa kontak ou chwazi, ak emoji pèsonalize.",
    platforms:["whatsapp"],
    execute:ctx => {
      if (!ctx.isOwner && !ctx.message?.key?.fromMe) return "⛔ Kòmand sa a rezève pou pwopriyetè NOVARA.";
      const args = ctx.args || [];
      const target = String(args[0] || "get").toLowerCase();
      const action = String(args[1] || "").toLowerCase();
      const current = getAutoLikeConfig();
      if (target === "get" || target === "show") {
        return "❤️‍🔥 AUTO-LIKE NOVARA\nStatus: " + (current.status ? "ON" : "OFF") +
          "\nMesaj prive: " + (current.message ? "ON" : "OFF") +
          "\nKontak: " + (current.scope === "all" ? "Tout kontak" : "Kontak chwazi (" + current.contacts.length + ")") +
          "\nEmoji: " + current.emoji +
          "\n\n.autolike status on/off\n.autolike message on/off\n.autolike all on/off\n.autolike scope all|selected\n.autolike contacts +509XXXXXXXX,+1XXXXXXXXXX\n.autolike emoji 🔥";
      }
      if (target === "emoji") {
        const emoji = args.slice(1).join(" ");
        if (!ALLOWED_EMOJIS.includes(emoji)) return "Emoji ki disponib: " + ALLOWED_EMOJIS.join(" ");
        setAutoLikeConfig({ emoji });
        return "✅ Emoji Auto Like la chanje pou " + emoji;
      }
      if (target === "scope") {
        if (!["all","selected"].includes(action)) return "Itilizasyon: .autolike scope all oswa .autolike scope selected";
        try { setAutoLikeConfig({ scope:action }); }
        catch (error) { return error.message; }
        return "✅ Auto Like ap vize " + (action === "all" ? "tout kontak yo." : "kontak ou chwazi yo.");
      }
      if (target === "contacts") {
        const numbers = args.slice(1).join(" ").split(/[\s,;]+/).filter(Boolean);
        try { setAutoLikeConfig({ contacts:numbers, scope:"selected" }); }
        catch (error) { return error.message; }
        return "✅ Lis kontak yo mete ajou (" + getAutoLikeConfig().contacts.length + "). Mòd selected aktive.";
      }
      if (![ "on", "off" ].includes(action)) return "Itilizasyon: .autolike status on/off | message on/off | all on/off";
      const enabled = action === "on";
      if (target === "status") setAutoLikeConfig({ status:enabled });
      else if (target === "message") setAutoLikeConfig({ message:enabled });
      else if (target === "all") setAutoLikeConfig({ status:enabled, message:enabled });
      else return "Chwazi status, message, all, scope, contacts, oswa emoji.";
      const updated = getAutoLikeConfig();
      return "🔥 Auto Like mete ajou.\nStatus: " + (updated.status ? "ON" : "OFF") +
        "\nMesaj prive: " + (updated.message ? "ON" : "OFF") + "\nEmoji: " + updated.emoji;
    }
  });
}

module.exports = { ALLOWED_EMOJIS, getAutoLikeConfig, setAutoLikeConfig, handleAutoLike, registerAutoLikeCommand };
