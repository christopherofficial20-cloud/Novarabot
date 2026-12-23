"use strict";
const fs = require("node:fs");
const path = require("node:path");

const file = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "autotyping.json");
const timers = new Map();
function readConfig() {
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return { enabled: value.enabled === true };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] autotyping config:", error.message);
    return { enabled: false };
  }
}
function getAutotypingConfig() { return readConfig(); }
function setAutotypingEnabled(enabled) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify({ enabled: enabled === true }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
  return readConfig();
}
async function handleAutotyping(sock, message) {
  const chatId = message?.key?.remoteJid;
  if (!readConfig().enabled || !chatId || message.key.fromMe || !message.message) return false;
  try {
    await sock.presenceSubscribe(chatId);
    await sock.sendPresenceUpdate("composing", chatId);
    const old = timers.get(chatId);
    if (old) clearTimeout(old);
    const timer = setTimeout(async () => {
      timers.delete(chatId);
      try { await sock.sendPresenceUpdate("paused", chatId); }
      catch (error) { console.error("[NOVARA] autotyping pause failed:", error?.message || error); }
    }, 2500);
    timer.unref?.();
    timers.set(chatId, timer);
    return true;
  } catch (error) {
    console.error("[NOVARA] autotyping failed:", error?.message || error);
    return false;
  }
}
function stopAutotypingTimers() {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
}
module.exports = { getAutotypingConfig, setAutotypingEnabled, handleAutotyping, stopAutotypingTimers };
