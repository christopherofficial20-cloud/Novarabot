"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const DATA_ROOT = path.resolve(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"));
function sessionConfigPath(sessionId) {
  const id = String(sessionId || "");
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error("ID sesyon WhatsApp la pa valab.");
  return path.join(DATA_ROOT, "autostatus", id + ".json");
}
function getAutoStatusConfig(sessionId) {
  // Validate before any filesystem fallback so unsafe IDs always fail closed.
  const id = String(sessionId || "");
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error("ID sesyon WhatsApp la pa valab.");
  const file = sessionConfigPath(id);
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return { enabled: value.enabled === true };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] autostatus config:", error.message);
    return { enabled: false };
  }
}
function setAutoStatusConfig(sessionId, enabled) {
  // Apply the same strict session boundary to writes.
  const id = String(sessionId || "");
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error("ID sesyon WhatsApp la pa valab.");
  if (typeof enabled !== "boolean") throw new TypeError("Eta autostatus dwe on oswa off.");
  const file = sessionConfigPath(id);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(temp, JSON.stringify({ enabled }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
  return getAutoStatusConfig(sessionId);
}
async function handleAutoStatus(sock, message, sessionId) {
  const key = message?.key;
  if (!key?.id || key.remoteJid !== "status@broadcast" || key.fromMe) return false;
  if (!getAutoStatusConfig(sessionId).enabled) return false;
  if (typeof sock?.readMessages !== "function") return false;
  try {
    await sock.readMessages([key]);
    return true;
  } catch (error) {
    console.error("[NOVARA/autostatus] status read failed:", error?.message || error);
    return false;
  }
}
function registerAutoStatusCommand() {
  registerCommand({
    name: "autostatus",
    description: "Aktive oswa dezaktive lekti otomatik status WhatsApp pou sesyon sa a.",
    aliases: ["auto-status"],
    permission: "owner",
    platforms: ["whatsapp"],
    execute: context => {
      const sessionId = context.sessionId || "default";
      const action = String(context.args?.[0] || "status").toLowerCase();
      if (action === "status" || action === "get") {
        const config = getAutoStatusConfig(sessionId);
        return "👁️ AUTO STATUS\nEta: " + (config.enabled ? "ON" : "OFF") +
          "\nSesyon: " + sessionId +
          "\n\n.autostatus on — aktive lekti status otomatik\n.autostatus off — dezaktive li";
      }
      if (action !== "on" && action !== "off") return "Itilizasyon: .autostatus on | off | status";
      const config = setAutoStatusConfig(sessionId, action === "on");
      return "✅ AutoStatus " + (config.enabled ? "aktive" : "dezaktive") + " pou sesyon sa a sèlman.";
    }
  });
}
module.exports = { getAutoStatusConfig, setAutoStatusConfig, handleAutoStatus, registerAutoStatusCommand };
