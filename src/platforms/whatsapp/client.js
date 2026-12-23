"use strict";
const path = require("node:path");
const pino = require("pino");
const qrcode = require("qrcode-terminal");
const { handleWhatsAppMessage } = require("./command-handler");
const { handleWelcomeJoin } = require("../../features/community/welcome");
const { handleGoodbyeLeave } = require("../../features/community/goodbye");
const { handleAutoread } = require("../../features/utility/autoread");
const { handleAutotyping } = require("../../features/utility/autotyping");
const { incrementMessageCount } = require("../../features/community/topmembers");
const { handleAutoLike } = require("../../features/utility/autolike");

let activeSocket;
let reconnectTimer;
let retry = 0;
let stopping = false;
let starting = false;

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
    sock.ev.on("group-participants.update", async update => {
      if (update.action === "add") await handleWelcomeJoin(sock, update.id, update.participants);
      if (update.action === "remove") await handleGoodbyeLeave(sock, update.id, update.participants);
    });
    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify") return;
      for (const message of messages || []) {
        incrementMessageCount(message);
        await handleAutoLike(sock, message);
        await handleAutotyping(sock, message);
        await handleAutoread(sock, message);
        await handleWhatsAppMessage(sock, message);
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
        const delay = Math.min(1000 * (2 ** retry++), max);
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
          starting = false;
          startWhatsApp().catch(error => console.error("[NOVARA/WhatsApp] reconnect failed", error));
        }, delay);
        console.warn("[NOVARA/WhatsApp] reconnect scheduled", delay);
      }
    });
    if (!state.creds.registered && process.env.WHATSAPP_PAIRING_NUMBER) {
      const number = process.env.WHATSAPP_PAIRING_NUMBER.replace(/\D/g, "");
      // Give the WhatsApp Web socket time to finish its initial handshake before requesting a pairing code.
      await new Promise(resolve => setTimeout(resolve, 5000));
      const code = await sock.requestPairingCode(number);
      console.log("[NOVARA/WhatsApp] pairing code:", code);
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
