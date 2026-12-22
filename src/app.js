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
  const whatsappEnabled = String(process.env.ENABLE_WHATSAPP || "true").toLowerCase() !== "false";
  const runWhatsApp = whatsappEnabled && (targets.includes("both") || targets.includes("whatsapp"));
  const runDiscord = targets.includes("both") || targets.includes("discord");

  console.log("[NOVARA] platform configuration:", {
    whatsapp: runWhatsApp ? "enabled" : "disabled",
    discord: runDiscord ? "enabled" : "disabled"
  });

  if (!runWhatsApp && !runDiscord) {
    throw new Error("No platform selected. Set ENABLE_WHATSAPP=true and/or PLATFORMS=discord.");
  }

  const tasks = [];\n  if (String(process.env.ENABLE_WHATSAPP_SESSION_API || "false").toLowerCase() === "true") {\n    const manager = require("./platforms/whatsapp/session-manager");\n    await manager.restoreSessions();\n    require("./services/whatsapp-session-api").startWhatsAppSessionApi();\n    console.log("[NOVARA] Multi-session WhatsApp API enabled.");\n  }
  if (runWhatsApp) {
    tasks.push(
      require("./platforms/whatsapp/client").startWhatsApp()
        .then(() => console.log("[NOVARA] WhatsApp startup initiated"))
        .catch(error => {
          console.error("[NOVARA/WhatsApp] startup failed:", error?.stack || error);
          throw error;
        })
    );
  } else {
    console.log("[NOVARA/WhatsApp] disabled by configuration.");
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
