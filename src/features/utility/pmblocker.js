"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const DATA_ROOT = path.resolve(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"));
const DEFAULT_MESSAGE = "⚠️ Mesaj prive yo fèmen pou kounye a. Tanpri kontakte owner NOVARA nan gwoup ofisyèl la.";
function configPath(sessionId) {
  const id = String(sessionId || "");
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error("ID sesyon WhatsApp la pa valab.");
  return path.join(DATA_ROOT, "pmblocker", id + ".json");
}
function getPmBlockerConfig(sessionId) {
  const file = configPath(sessionId);
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return {
      enabled: value.enabled === true,
      message: typeof value.message === "string" && value.message.trim()
        ? value.message.slice(0, 500)
        : DEFAULT_MESSAGE
    };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] pmblocker config:", error.message);
    return { enabled: false, message: DEFAULT_MESSAGE };
  }
}
function setPmBlockerConfig(sessionId, updates = {}) {
  const current = getPmBlockerConfig(sessionId);
  const enabled = updates.enabled === undefined ? current.enabled : updates.enabled;
  const message = updates.message === undefined ? current.message : String(updates.message).trim();
  if (typeof enabled !== "boolean") throw new TypeError("Eta PM Blocker dwe on oswa off.");
  if (!message || message.length > 500) throw new Error("Mesaj la dwe genyen ant 1 ak 500 karaktè.");
  const file = configPath(sessionId);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(temp, JSON.stringify({ enabled, message }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
  return getPmBlockerConfig(sessionId);
}
function registerPmBlockerCommand() {
  registerCommand({
    name: "pmblocker",
    description: "Bloke mesaj prive sou sesyon WhatsApp sa a; owner sèlman ka aktive li.",
    permission: "owner",
    platforms: ["whatsapp"],
    execute: context => {
      const sessionId = context.sessionId || "default";
      const action = String(context.args?.[0] || "status").toLowerCase();
      const current = getPmBlockerConfig(sessionId);
      if (action === "status" || action === "get") {
        return "🛡️ PM BLOCKER\nEta: " + (current.enabled ? "ON" : "OFF") +
          "\nMesaj: " + current.message +
          "\n\n.pmblocker on\n.pmblocker off\n.pmblocker setmsg <mesaj>";
      }
      if (action === "setmsg") {
        const message = (context.args || []).slice(1).join(" ").trim();
        if (!message) return "Itilizasyon: .pmblocker setmsg <mesaj>";
        setPmBlockerConfig(sessionId, { message });
        return "✅ Mesaj PM Blocker la ajou pou sesyon sa a.";
      }
      if (action !== "on" && action !== "off") return "Itilizasyon: .pmblocker on | off | status | setmsg <mesaj>";
      const updated = setPmBlockerConfig(sessionId, { enabled: action === "on" });
      return "✅ PM Blocker " + (updated.enabled ? "aktive" : "dezaktive") + " pou sesyon sa a sèlman.";
    }
  });
}
module.exports = { DEFAULT_MESSAGE, getPmBlockerConfig, setPmBlockerConfig, registerPmBlockerCommand };
