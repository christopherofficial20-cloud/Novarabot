const path = require("node:path");
const fs = require("node:fs");
const pino = require("pino");
const qrcode = require("qrcode-terminal");
const { context, trace, tracer, withSpan, SpanKind, SpanStatusCode } = require("./tracing");

async function startWhatsApp() {
  const baileys = await import("@whiskeysockets/baileys");
  const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = baileys;
  const sessionDir = path.resolve(process.env.WHATSAPP_SESSION_DIR || "./sessions/whatsapp");
  fs.mkdirSync(sessionDir, { recursive: true });

  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  // One trace per connection attempt, ended once WhatsApp answers (connected or asking
  // to pair) or the connection closes.
  let connectSpan = tracer.startSpan("whatsapp connect", {
    root: true,
    kind: SpanKind.CLIENT,
    attributes: { "peer.service": "whatsapp" }
  });
  const endConnectSpan = () => {
    connectSpan?.end();
    connectSpan = null;
  };

  // Created inside the span's context so the WebSocket upgrade request nests under it.
  const sock = context.with(trace.setSpan(context.active(), connectSpan), () => makeWASocket({
    auth: state,
    logger: pino({ level: process.env.NODE_ENV === "production" ? "warn" : "info" }),
    printQRInTerminal: false,
    browser: ["NOVARA", "Chrome", "1.0.0"]
  }));

  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", async update => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      qrcode.generate(qr, { small: true });
      connectSpan?.setAttribute("whatsapp.pairing_required", true);
      endConnectSpan();
    }
    if (connection === "open") {
      console.log("[NOVARA/WhatsApp] Connected.");
      endConnectSpan();
    }
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      if (code) connectSpan?.setAttribute("whatsapp.disconnect_code", code);
      connectSpan?.setStatus({ code: SpanStatusCode.ERROR, message: "connection closed before opening" });
      endConnectSpan();
      console.warn("[NOVARA/WhatsApp] Connection closed. Reconnect:", shouldReconnect);
      if (shouldReconnect) setTimeout(() => startWhatsApp().catch(console.error), 3000);
      else console.error("[NOVARA/WhatsApp] Logged out. Remove the local session only if you intend to pair again.");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    const attributes = { "messaging.system": "whatsapp", "messaging.batch.message_count": messages.length };
    await withSpan("whatsapp messages.upsert", { root: true, kind: SpanKind.CONSUMER, attributes }, async () => {
      for (const message of messages) {
        if (!message.message || message.key.fromMe) continue;
        // Legacy Knightbot-MD command handlers will be integrated through the adapter layer.
        // Do not log message bodies or authentication/session data.
      }
    });
  });

  const phone = (process.env.WHATSAPP_PAIRING_NUMBER || "").replace(/\D/g, "");
  if (phone && !state.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(phone);
        console.log("[NOVARA/WhatsApp] Pairing code:", code);
      } catch (error) {
        console.error("[NOVARA/WhatsApp] Pairing-code request failed:", error.message);
      }
    }, 4000);
  }

  return sock;
}

module.exports = { startWhatsApp };
