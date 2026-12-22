import "dotenv/config";
import makeWASocket, { DisconnectReason, useMultiFileAuthState } from "@whiskeysockets/baileys";
import pino from "pino";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });
const sessionDir = process.env.WHATSAPP_SESSION_DIR;
if (!sessionDir) {
  logger.error("WHATSAPP_SESSION_DIR is required. Configure a private persistent volume before starting.");
  process.exit(1);
}
await mkdir(sessionDir, { recursive: true, mode: 0o700 });
const { state, saveCreds } = await useMultiFileAuthState(join(sessionDir, "primary"));

let stopping = false;
let reconnectTimer: NodeJS.Timeout | undefined;

async function connect(): Promise<void> {
  if (stopping) return;
  const socket = makeWASocket({
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: ["NOVARA", "Chrome", "2.0.0"]
  });

  socket.ev.on("creds.update", saveCreds);
  socket.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) logger.info("WhatsApp QR available; deliver it only through an authenticated private admin channel.");
    if (connection === "open") logger.info("NOVARA WhatsApp connected.");
    if (connection === "close" && !stopping) {
      const code = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        logger.error("WhatsApp session logged out; manual re-authentication is required.");
        return;
      }
      reconnectTimer = setTimeout(() => void connect(), 3_000);
    }
  });
}

process.on("SIGINT", () => { stopping = true; if (reconnectTimer) clearTimeout(reconnectTimer); process.exit(0); });
process.on("SIGTERM", () => { stopping = true; if (reconnectTimer) clearTimeout(reconnectTimer); process.exit(0); });
await connect();
