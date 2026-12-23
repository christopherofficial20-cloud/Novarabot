"use strict";
const { version } = require("../../../package.json");
const { registerCommand } = require("../../core/command-registry");

function formatUptime(totalSeconds) {
  let remaining = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const days = Math.floor(remaining / 86400);
  remaining %= 86400;
  const hours = Math.floor(remaining / 3600);
  remaining %= 3600;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const parts = [];
  if (days) parts.push(days + "d");
  if (hours) parts.push(hours + "h");
  if (minutes) parts.push(minutes + "m");
  if (seconds || parts.length === 0) parts.push(seconds + "s");
  return parts.join(" ");
}

function getMessageAgeMs(message, now = Date.now()) {
  const raw = message?.messageTimestamp;
  const timestamp = typeof raw === "object" && raw !== null && typeof raw.toNumber === "function"
    ? raw.toNumber()
    : Number(raw);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return null;
  const age = now - timestamp * 1000;
  return age >= 0 && age <= 24 * 60 * 60 * 1000 ? Math.round(age) : null;
}

function createPingResponse({ message, uptimeSeconds = process.uptime(), now = Date.now() } = {}) {
  const age = getMessageAgeMs(message, now);
  return [
    "🏓 *Pong! NOVARA aktif.*",
    age === null ? "⚡ Tan repons: pa disponib" : "⚡ Tan depi mesaj la rive: " + age + " ms",
    "⏱️ Uptime: " + formatUptime(uptimeSeconds),
    "🔖 Vèsyon: v" + version
  ].join("\n");
}

function registerPingCommand() {
  registerCommand({
    name: "ping",
    aliases: ["alive"],
    description: "Verifye si NOVARA aktif, tan repons ak uptime.",
    platforms: ["whatsapp", "discord"],
    execute: ctx => createPingResponse({ message: ctx.message })
  });
}

module.exports = { formatUptime, getMessageAgeMs, createPingResponse, registerPingCommand };
