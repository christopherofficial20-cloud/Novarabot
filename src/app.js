"use strict";
const { registerAllCommands } = require("./core/register-commands");

async function start() {
  registerAllCommands();

  const targets = String(process.env.PLATFORMS || "both")
    .toLowerCase()
    .split(",")
    .map(value => value.trim())
    .filter(Boolean);
  const whatsappEnabled = String(process.env.ENABLE_WHATSAPP || "true").toLowerCase() !== "false";
  const discordEnabled = String(process.env.ENABLE_DISCORD || "true").toLowerCase() !== "false";
  const sessionApiEnabled = String(process.env.ENABLE_WHATSAPP_SESSION_API || "false").toLowerCase() === "true";
  const runWhatsApp = !sessionApiEnabled && whatsappEnabled && (targets.includes("both") || targets.includes("whatsapp"));
  const runDiscord = discordEnabled && (targets.includes("both") || targets.includes("discord"));

  console.log("[NOVARA] platform configuration:", {
    whatsapp: runWhatsApp ? "enabled" : sessionApiEnabled ? "managed by private pairing dashboard" : "disabled",
    discord: runDiscord ? "enabled" : "disabled"
  });

  if (!runWhatsApp && !runDiscord && !sessionApiEnabled) {
    throw new Error("No platform selected. Enable WhatsApp and/or Discord, or the private WhatsApp pairing dashboard.");
  }

  const tasks = [];
  if (sessionApiEnabled) {
    // Bind the HTTP listener before restoring Baileys sessions. Session restore
    // can be slow or fail (e.g. volume write errors); it must not prevent
    // Railway from reaching the dashboard and health endpoint on PORT.
    require("./services/whatsapp-session-api").startWhatsAppSessionApi();
    console.log("[NOVARA] Private WhatsApp pairing dashboard HTTP server started.");

    const manager = require("./platforms/whatsapp/session-manager");
    tasks.push(manager.restoreSessions()
      .then(count => console.log("[NOVARA/WhatsApp] restored session registry", { sessions: count }))
      .catch(error => {
        console.error("[NOVARA/WhatsApp] session restore failed; dashboard remains available:", error?.stack || error);
      }));
    console.log("[NOVARA] Standard WhatsApp socket is disabled to prevent duplicate logins.");
  } else if (runWhatsApp) {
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
      console.log("[NOVARA/Discord] Discord integration is inactive: DISCORD_BOT_TOKEN is not configured. WhatsApp can continue.");
    } else {
      tasks.push(
        require("./discord").startDiscord()
          .catch(error => {
            console.error("[NOVARA/Discord] startup failed:", error?.stack || error);
            throw error;
          })
      );
    }
  } else {
    console.log("[NOVARA/Discord] disabled by configuration.");
  }

  if (!tasks.length) {
    throw new Error("No platform could start. Configure DISCORD_BOT_TOKEN or enable WhatsApp.");
  }

  const results = await Promise.allSettled(tasks);
  const failures = results.filter(result => result.status === "rejected");
  if (failures.length === results.length) {
    throw new AggregateError(failures.map(result => result.reason), "All configured NOVARA platforms failed to start.");
  }
  if (failures.length) console.error("[NOVARA] One platform failed; another platform remains active.");
  return results;
}

module.exports = { start };
