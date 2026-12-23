"use strict";
const { registerCommand } = require("../../core/command-registry");
const { getAutoreadConfig } = require("./autoread");
const { getAutotypingConfig } = require("./autotyping");
const { getAntilinkConfig } = require("../moderation/antilink");
const { getBadwordConfig } = require("../moderation/antibadword");
const { getWelcomeConfig } = require("../community/welcome");
const { getGoodbyeConfig } = require("../community/goodbye");

function createSettingsSnapshot({ platform = "whatsapp", chatId = "", env = process.env, configs = {} } = {}) {
  const isGroup = String(chatId).endsWith("@g.us");
  return {
    platform,
    ai: env.FEATURE_AI === "true" && Boolean(env.AI_API_URL && env.AI_API_KEY && env.AI_MODEL),
    translation: Boolean(env.TRANSLATE_API_URL),
    gif: Boolean(env.GIPHY_API_KEY),
    autoread: configs.autoread?.enabled === true,
    autotyping: configs.autotyping?.enabled === true,
    group: isGroup ? {
      antilink: configs.antilink?.enabled === true,
      antibadword: configs.antibadword?.enabled === true,
      welcome: configs.welcome?.enabled === true,
      goodbye: configs.goodbye?.enabled === true
    } : null
  };
}

function onOff(value) { return value ? "ON" : "OFF"; }
function formatSettings(snapshot) {
  const lines = [
    "⚙️ *PARAMÈT NOVARA*",
    "",
    "Platfòm: " + (snapshot.platform || "whatsapp"),
    "AI: " + onOff(snapshot.ai),
    "Tradiksyon: " + onOff(snapshot.translation),
    "Rechèch GIF: " + onOff(snapshot.gif),
    "Auto-read: " + onOff(snapshot.autoread),
    "Auto-typing: " + onOff(snapshot.autotyping)
  ];
  if (snapshot.group) {
    lines.push("", "*Paramèt gwoup sa a*");
    lines.push("Antilink: " + onOff(snapshot.group.antilink));
    lines.push("Antibadword: " + onOff(snapshot.group.antibadword));
    lines.push("Welcome: " + onOff(snapshot.group.welcome));
    lines.push("Goodbye: " + onOff(snapshot.group.goodbye));
  } else {
    lines.push("", "Pou wè paramèt pwoteksyon gwoup yo, itilize .settings anndan yon gwoup WhatsApp.");
  }
  lines.push("", "Remak: .settings sèlman montre eta yo; li pa aktive oswa dezaktive okenn fonksyon.");
  return lines.join("\n");
}

function getCurrentSettings(ctx) {
  const isGroup = String(ctx.chatId || "").endsWith("@g.us");
  return createSettingsSnapshot({
    platform:ctx.platform,
    chatId:ctx.chatId,
    configs:{
      autoread:getAutoreadConfig(),
      autotyping:getAutotypingConfig(),
      antilink:isGroup ? getAntilinkConfig(ctx.chatId) : null,
      antibadword:isGroup ? getBadwordConfig(ctx.chatId) : null,
      welcome:isGroup ? getWelcomeConfig(ctx.chatId) : null,
      goodbye:isGroup ? getGoodbyeConfig(ctx.chatId) : null
    }
  });
}

function registerSettingsCommand() {
  registerCommand({
    name:"settings",
    description:"Montre eta konfigirasyon NOVARA san chanje okenn paramèt.",
    permission:"owner",
    execute:ctx => formatSettings(getCurrentSettings(ctx))
  });
}

module.exports = { createSettingsSnapshot, formatSettings, getCurrentSettings, registerSettingsCommand };
