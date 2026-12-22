"use strict";
const commands = new Map();

function registerCommand(command) {
  if (!command || !/^[a-z0-9_-]+$/i.test(command.name || "") || typeof command.execute !== "function") {
    throw new TypeError("Invalid NOVARA command definition.");
  }
  const normalized = { aliases:[], platforms:["whatsapp","discord"], permission:"user", enabled:true, ...command };
  for (const key of [normalized.name, ...normalized.aliases]) {
    const alias = String(key).toLowerCase();
    if (commands.has(alias)) throw new Error("Duplicate command or alias: " + alias);
    commands.set(alias, normalized);
  }
  return normalized;
}

function getCommands({ platform, enabledOnly = true } = {}) {
  return [...new Set(commands.values())].filter(command =>
    (!enabledOnly || command.enabled) && (!platform || command.platforms.includes(platform))
  );
}

async function executeCommand(name, context) {
  const command = commands.get(String(name || "").toLowerCase());
  if (!command || !command.enabled || !command.platforms.includes(context.platform)) return null;
  if (command.permission === "owner" && !context.isOwner) return "⛔ Se sèlman owner NOVARA ki ka itilize command sa a.";
  if (command.permission === "admin" && !context.isAdmin) return "⛔ Se sèlman admin ki ka itilize command sa a.";
  return command.execute(context);
}
module.exports = { registerCommand, getCommands, executeCommand };
