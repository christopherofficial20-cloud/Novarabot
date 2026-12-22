"use strict";
const { registerNovaraCommands } = require("./features/novara/commands");
const { registerCommunityCommands } = require("./features/community/commands");
const { registerModerationCommands } = require("./features/moderation/commands");
const { registerUtilityCommands } = require("./features/utility/commands");
const { registerGameCommands } = require("./features/games/commands");
async function start() {
  registerNovaraCommands();
  registerCommunityCommands();
  registerModerationCommands();
  registerUtilityCommands();
  registerGameCommands();
  const targets = String(process.env.PLATFORMS || "both").toLowerCase().split(",").map(x => x.trim());
  const runWhatsApp = targets.includes("both") || targets.includes("whatsapp");
  const runDiscord = targets.includes("both") || targets.includes("discord");
  const tasks = [];
  if (runWhatsApp) tasks.push(require("./platforms/whatsapp/client").startWhatsApp());
  if (runDiscord) tasks.push(require("./platforms/discord/client").startDiscord());
  if (!tasks.length) throw new Error("PLATFORMS must be whatsapp, discord, or both.");
  await Promise.all(tasks);
}
module.exports = { start };
