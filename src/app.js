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

  const targets = String(process.env.PLATFORMS || "both")
    .toLowerCase()
    .split(",")
    .map(value => value.trim())
    .filter(Boolean);
  const runWhatsApp = targets.includes("both") || targets.includes("whatsapp");
  const runDiscord = targets.includes("both") || targets.includes("discord");
  if (!runWhatsApp && !runDiscord) {
    throw new Error("PLATFORMS must be whatsapp, discord, or both.");
  }

  const tasks = [];
  if (runWhatsApp) {
    tasks.push(
      require("./platforms/whatsapp/client").startWhatsApp()
        .then(() => console.log("[NOVARA] WhatsApp startup initiated"))
        .catch(error => {
          console.error("[NOVARA/WhatsApp] startup failed:", error?.stack || error);
          throw error;
        })
    );
  }

  if (runDiscord) {
    if (!process.env.DISCORD_BOT_TOKEN) {
      console.warn("[NOVARA/Discord] DISCORD_BOT_TOKEN is missing; Discord is waiting for configuration. WhatsApp can continue.");
    } else {
      tasks.push(
        require("./platforms/discord/client").startDiscord()
          .catch(error => {
            console.error("[NOVARA/Discord] startup failed:", error?.stack || error);
            throw error;
          })
      );
    }
  }

  if (!tasks.length) {
    throw new Error("No platform could start. Configure DISCORD_BOT_TOKEN or enable WhatsApp.");
  }

  const results = await Promise.allSettled(tasks);
  const failures = results.filter(result => result.status === "rejected");
  if (failures.length === results.length) {
    throw new AggregateError(failures.map(result => result.reason), "All configured NOVARA platforms failed to start.");
  }
  if (failures.length) {
    console.error("[NOVARA] One platform failed; the other platform remains active.");
  }
  return results;
}

module.exports = { start };
