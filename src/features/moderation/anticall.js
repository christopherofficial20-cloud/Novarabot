"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");

const configFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "anticall.json");

function normalizeSessionId(sessionId = "default") {
  const id = String(sessionId || "default");
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) throw new Error("Invalid WhatsApp session ID for anticall.");
  return id;
}
function readAllConfig() {
  try {
    const value = JSON.parse(fs.readFileSync(configFile, "utf8"));
    // Migrate the old single-account setting to the standard/default session only.
    if (typeof value?.enabled === "boolean") return { sessions: { default: { enabled: value.enabled } } };
    return value && typeof value.sessions === "object" && value.sessions ? value : { sessions: {} };
  } catch (error) {
    if (error.code !== "ENOENT") console.error("[NOVARA] anticall config:", error.message);
    return { sessions: {} };
  }
}
function readConfig(sessionId = "default") {
  const id = normalizeSessionId(sessionId);
  return { enabled: readAllConfig().sessions[id]?.enabled === true };
}
function writeConfig(enabled, sessionId = "default") {
  const id = normalizeSessionId(sessionId);
  const config = readAllConfig();
  config.sessions[id] = { enabled: Boolean(enabled) };
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  const temp = configFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(temp, configFile);
  return readConfig(id);
}
async function handleIncomingCalls(sock, calls, sessionId = "default") {
  if (!readConfig(sessionId).enabled) return 0;
  if (typeof sock?.rejectCall !== "function") {
    console.warn("[NOVARA/Anticall] This Baileys socket does not expose rejectCall; incoming calls were not rejected.");
    return 0;
  }
  let rejected = 0;
  for (const call of Array.isArray(calls) ? calls : []) {
    if (call?.status !== "offer" || !call?.id || !call?.from) continue;
    try {
      await sock.rejectCall(call.id, call.from);
      rejected += 1;
      const chat = String(call.from);
      if ((chat.endsWith("@s.whatsapp.net") || chat.endsWith("@lid")) && typeof sock.sendMessage === "function") {
        await sock.sendMessage(chat, { text: "📵 Apèl WhatsApp yo pa disponib sou nimewo sa a. Tanpri voye yon mesaj." }).catch(() => {});
      }
    } catch (error) {
      console.error("[NOVARA/Anticall] Could not reject incoming call:", error?.message || error);
    }
  }
  return rejected;
}
function registerAnticallCommand() {
  registerCommand({
    name: "anticall",
    description: "Bloke apèl WhatsApp k ap antre pou sesyon sa a (pwopriyetè NOVARA sèlman).",
    permission: "owner",
    platforms: ["whatsapp"],
    execute: ctx => {
      const sessionId = ctx.sessionId || "default";
      const action = String(ctx.args?.[0] || "status").toLowerCase();
      if (action === "status" || action === "get") {
        return "Anticall (" + sessionId + "): " + (readConfig(sessionId).enabled ? "ON" : "OFF") + "\nItilizasyon: .anticall on | off | status";
      }
      if (action !== "on" && action !== "off") return "Itilizasyon: .anticall on | off | status";
      const config = writeConfig(action === "on", sessionId);
      return "Anticall (" + sessionId + ") " + (config.enabled ? "aktive" : "dezaktive") + ". " +
        (config.enabled ? "NOVARA ap eseye refize apèl k ap antre sou sesyon sa a." : "NOVARA pap refize apèl otomatikman sou sesyon sa a.");
    }
  });
}
module.exports = { normalizeSessionId, readAllConfig, readConfig, writeConfig, handleIncomingCalls, registerAnticallCommand };
