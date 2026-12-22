import "dotenv/config";
import makeWASocket, { DisconnectReason, useMultiFileAuthState } from "@whiskeysockets/baileys";
import Fastify from "fastify";
import helmet from "@fastify/helmet";
import pino from "pino";
import QRCode from "qrcode";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { timingSafeEqual } from "node:crypto";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });
const sessionDir = process.env.WHATSAPP_SESSION_DIR;
const controlToken = process.env.WHATSAPP_CONTROL_TOKEN;
if (!sessionDir) throw new Error("WHATSAPP_SESSION_DIR is required; use a private persistent volume.");
if (!controlToken || Buffer.byteLength(controlToken) < 32) {
  throw new Error("WHATSAPP_CONTROL_TOKEN must contain at least 32 bytes.");
}

await mkdir(sessionDir, { recursive: true, mode: 0o700 });
const authDir = join(sessionDir, "primary");
await mkdir(authDir, { recursive: true, mode: 0o700 });
const { state, saveCreds } = await useMultiFileAuthState(authDir);

type ConnectionStatus = "starting" | "connecting" | "open" | "close" | "logged_out";
let status: ConnectionStatus = "starting";
let activeSocket: ReturnType<typeof makeWASocket> | undefined;
let qrDataUrl: string | undefined;
let qrExpiresAt = 0;
let reconnectTimer: NodeJS.Timeout | undefined;
let stopping = false;
let manuallyPaused = false;
let pairingInProgress = false;
let lastPairingAt = 0;

function authorized(header?: string): boolean {
  if (!header?.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(controlToken!);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function connect(): Promise<void> {
  if (stopping || manuallyPaused) return;
  status = "connecting";
  const socket = makeWASocket({
    auth: state,
    logger,
    browser: ["NOVARA", "Chrome", "2.0.0"],
    markOnlineOnConnect: false
  });
  activeSocket = socket;
  socket.ev.on("creds.update", saveCreds);
  socket.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (qr && !state.creds.registered) {
      try {
        qrDataUrl = await QRCode.toDataURL(qr, { errorCorrectionLevel: "M", margin: 2, width: 320 });
        qrExpiresAt = Date.now() + 45_000;
      } catch (error) {
        logger.error({ err: error }, "Unable to render WhatsApp QR.");
      }
    }
    if (connection === "connecting") status = "connecting";
    if (connection === "open") {
      status = "open";
      qrDataUrl = undefined;
      qrExpiresAt = 0;
      logger.info("NOVARA WhatsApp connected.");
    }
    if (connection === "close" && !stopping && !manuallyPaused) {
      qrDataUrl = undefined;
      qrExpiresAt = 0;
      const code = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        status = "logged_out";
        logger.error("WhatsApp logged out; manual re-authentication is required.");
        return;
      }
      status = "close";
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => void connect(), 3_000);
    }
  });
}

const control = Fastify({ logger: false, bodyLimit: 1024 });
await control.register(helmet);
control.addHook("preHandler", async (request, reply) => {
  if (!authorized(request.headers.authorization)) {
    return reply.code(401).send({ error: "unauthorized" });
  }
});

control.post("/internal/v1/whatsapp/start", async () => {
  manuallyPaused = false;
  if (status !== "open" && !reconnectTimer) void connect();
  return { accepted: true, status };
});

control.post("/internal/v1/whatsapp/stop", async () => {
  manuallyPaused = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = undefined;
  activeSocket?.end(undefined);
  status = "close";
  qrDataUrl = undefined;
  qrExpiresAt = 0;
  return { accepted: true, status };
});

control.post("/internal/v1/whatsapp/restart", async () => {
  manuallyPaused = false;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => void connect(), 1_000);
  activeSocket?.end(undefined);
  return { accepted: true, message: "WhatsApp engine restart requested." };
});

control.get("/internal/v1/whatsapp/status", async () => ({
  service: "NOVARA WhatsApp",
  status,
  authenticated: Boolean(state.creds.registered)
}));

control.get("/internal/v1/whatsapp/qr", async (_request, reply) => {
  if (status === "open") return reply.code(409).send({ error: "already_connected" });
  if (!qrDataUrl || Date.now() >= qrExpiresAt) {
    qrDataUrl = undefined;
    return reply.code(404).send({ error: "qr_not_available", message: "Wait for a fresh QR event and try again." });
  }
  return { qrDataUrl, expiresAt: new Date(qrExpiresAt).toISOString(), expiresInSeconds: Math.max(0, Math.floor((qrExpiresAt - Date.now()) / 1000)) };
});

control.post<{ Body: { phoneNumber?: string } }>("/internal/v1/whatsapp/pairing-code", async (request, reply) => {
  const phoneNumber = request.body?.phoneNumber?.trim();
  if (!phoneNumber || !/^\d{8,15}$/.test(phoneNumber)) {
    return reply.code(400).send({ error: "invalid_phone_number", message: "Use country code and digits only; do not include +, spaces or hyphens." });
  }
  if (status === "open" || state.creds.registered) return reply.code(409).send({ error: "already_registered" });
  const socket = activeSocket;
  if (!socket) return reply.code(503).send({ error: "whatsapp_not_ready" });
  if (pairingInProgress) return reply.code(409).send({ error: "pairing_request_in_progress" });
  if (Date.now() - lastPairingAt < 60_000) return reply.code(429).send({ error: "pairing_rate_limited", retryAfterSeconds: Math.ceil((60_000 - (Date.now() - lastPairingAt)) / 1000) });

  pairingInProgress = true;
  lastPairingAt = Date.now();
  try {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    const code = await socket.requestPairingCode(phoneNumber);
    return { pairingCode: code, message: "Enter this code in WhatsApp Linked devices. Treat it as a secret." };
  } catch (error) {
    logger.warn("WhatsApp pairing request failed; sensitive pairing details were suppressed.");
    return reply.code(502).send({ error: "pairing_request_failed", message: "WhatsApp did not issue a pairing code. Wait before trying again." });
  } finally {
    pairingInProgress = false;
  }
});

const controlPort = Number(process.env.WHATSAPP_CONTROL_PORT ?? 3001);
const controlHost = process.env.WHATSAPP_CONTROL_HOST ?? "127.0.0.1";
await connect();
await control.listen({ port: controlPort, host: controlHost });
logger.info({ host: controlHost, port: controlPort }, "NOVARA private WhatsApp control API listening.");

async function shutdown(): Promise<void> {
  stopping = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  await control.close().catch(() => undefined);
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
