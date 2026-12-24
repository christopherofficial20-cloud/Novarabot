"use strict";
const path = require("node:path");
const pino = require("pino");
const qrcode = require("qrcode-terminal");
const { handleWhatsAppMessage, shouldProcessWhatsAppUpsert } = require("./command-handler");
const { handleWelcomeJoin } = require("../../features/community/welcome");
const { handleGoodbyeLeave } = require("../../features/community/goodbye");
const { handleAutoread } = require("../../features/utility/autoread");
const { handleAutoStatus } = require("../../features/utility/autostatus");
const { handleAutotyping } = require("../../features/utility/autotyping");
const { incrementMessageCount } = require("../../features/community/topmembers");
const { handleAutoLike } = require("../../features/utility/autolike");
const { rememberStatusMessage } = require("../../features/utility/savestatus");
const { handleViewOnceAlert } = require("../../features/utility/viewonce-alert");
const { handleDeletedMessage } = require("../../features/moderation/antidelete");
const { handleIncomingCalls } = require("../../features/moderation/anticall");

let activeSocket;
let reconnectTimer;
let retry = 0;
let stopping = false;
let starting = false;
let lastPairingAttemptAt = 0;

const RATE_LIMIT_BACKOFF_MS = Math.max(15 * 60 * 1000, Number(process.env.WHATSAPP_RATE_LIMIT_RETRY_MS || 15 * 60 * 1000));
const PAIRING_COOLDOWN_MS = Math.max(15 * 60 * 1000, Number(process.env.WHATSAPP_PAIRING_COOLDOWN_MS || 15 * 60 * 1000));

function isRateLimited(error) {
  return error?.data === 429 || error?.output?.statusCode === 429 || error?.statusCode === 429;
}

async function startWhatsApp() {
  if (starting) return activeSocket;
  starting = true;
  try {
    const baileys = await import("@whiskeysockets/baileys");
    const makeWASocket = baileys.default;
    const { useMultiFileAuthState, DisconnectReason } = baileys;
    const sessionDir = path.resolve(process.env.WHATSAPP_SESSION_DIR || "./sessions/whatsapp");
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    const sock = makeWASocket({
      auth:state,
      logger:pino({ level:process.env.LOG_LEVEL || "info" }),
      printQRInTerminal:false,
      browser:["NOVARA","Chrome","1.0"],
      markOnlineOnConnect:false,
      syncFullHistory:false
    });
    activeSocket = sock;
    sock.ev.on("creds.update", saveCreds);
    sock.ev.on("call", calls => handleIncomingCalls(sock, calls, "default").catch(error => console.error("[NOVARA/Anticall]", error?.message || error)));
    sock.ev.on("group-participants.update", async update => {
      if (update.action === "add") await handleWelcomeJoin(sock, update.id, update.participants);
      if (update.action === "remove") await handleGoodbyeLeave(sock, update.id, update.participants);
    });
    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      for (const message of messages || []) {
        if (!shouldProcessWhatsAppUpsert(type, message)) continue;
        if (await handleDeletedMessage(sock, message, "default")) continue;
        if (await handleViewOnceAlert(sock, message)) continue;
        rememberStatusMessage(message);
        await handleAutoStatus(sock, message, "default");
        incrementMessageCount(message);
        await handleAutoLike(sock, message);
        await handleAutotyping(sock, message);
        await handleAutoread(sock, message);
        await handleWhatsAppMessage(sock, message, { sessionId: "default" });
      }
    });
    sock.ev.on("connection.update", update => {
      const { connection, lastDisconnect, qr } = update;
      if (qr) qrcode.generate(qr, { small:true });
      if (connection === "open") { retry = 0; console.log("[NOVARA/WhatsApp] connected"); }
      if (connection === "close" && !stopping) {
        const code = lastDisconnect?.error?.output?.statusCode;
        if (code === DisconnectReason.loggedOut) {
          console.error("[NOVARA/WhatsApp] logged out; re-pair manually after checking the session.");
          return;
        }
        const max = Number(process.env.WHATSAPP_RECONNECT_MAX_MS || 60000);
        const rateLimited = isRateLimited(lastDisconnect?.error);
        const delay = rateLimited
          ? RATE_LIMIT_BACKOFF_MS
          : Math.min(5000 * (2 ** retry++), max);
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
          starting = false;
          startWhatsApp().catch(error => console.error("[NOVARA/WhatsApp] reconnect failed", error));
        }, delay);
        console.warn("[NOVARA/WhatsApp] reconnect scheduled", delay);
      }
    });
    if (!state.creds.registered && process.env.WHATSAPP_PAIRING_NUMBER) {
      const now = Date.now();
      const elapsed = now - lastPairingAttemptAt;
      if (elapsed < PAIRING_COOLDOWN_MS) {
        const remaining = Math.ceil((PAIRING_COOLDOWN_MS - elapsed) / 1000);
        console.warn("[NOVARA/WhatsApp] pairing request skipped; retry in " + remaining + "s.");
      } else {
        const number = process.env.WHATSAPP_PAIRING_NUMBER.replace(/\D/g, "");
        lastPairingAttemptAt = now;
        await new Promise(resolve => setTimeout(resolve, 10000));
        try {
          const pairingCode = await sock.requestPairingCode(number);
          console.log("[NOVARA/WhatsApp] pairing code:", pairingCode);
        } catch (error) {
          const limited = isRateLimited(error);
          console.error(
            "[NOVARA/WhatsApp] pairing request failed" + (limited ? " (HTTP 429 rate limit)" : "") + "; automatic retry is paused for at least 15 minutes.",
            error?.message || error
          );
        }
      }
    }
    return sock;
  } finally { starting = false; }
}

function stopWhatsApp() {
  stopping = true;
  clearTimeout(reconnectTimer);
  activeSocket?.end?.(new Error("NOVARA shutdown"));
}
module.exports = { startWhatsApp, stopWhatsApp };
