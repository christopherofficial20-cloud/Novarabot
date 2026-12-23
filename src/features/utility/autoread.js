"use strict";
const fs = require("node:fs");
const path = require("node:path");

const file = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "autoread.json");
function readConfig() {
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return { enabled: value.enabled === true };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] autoread config:", error.message);
    return { enabled: false };
  }
}
function getAutoreadConfig() { return readConfig(); }
function setAutoreadEnabled(enabled) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify({ enabled: enabled === true }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
  return readConfig();
}
async function handleAutoread(sock, message) {
  if (!readConfig().enabled || !message?.key?.remoteJid || !message?.key?.id || message.key.fromMe) return false;
  try {
    await sock.readMessages([{ remoteJid: message.key.remoteJid, id: message.key.id, participant: message.key.participant }]);
    return true;
  } catch (error) {
    console.error("[NOVARA] autoread failed:", error?.message || error);
    return false;
  }
}
module.exports = { getAutoreadConfig, setAutoreadEnabled, handleAutoread };
