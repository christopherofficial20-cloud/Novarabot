"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const pino = require("pino");
const { handleWhatsAppMessage } = require("./command-handler");

const root = path.resolve(process.env.WHATSAPP_SESSIONS_ROOT || "./sessions/whatsapp-multi");
const registryPath = path.join(root, "registry.json");
const sessions = new Map();
const registry = new Map();
let baileysPromise;

function safeId(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(value)) throw new Error("Invalid WhatsApp session ID.");
  return value;
}
async function ensureRoot() {
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  try {
    const rows = JSON.parse(await fs.readFile(registryPath, "utf8"));
    for (const row of rows) if (row?.id && row?.ownerId) registry.set(row.id, row);
  } catch (error) { if (error.code !== "ENOENT") throw error; }
}
async function saveRegistry() {
  const tmp = registryPath + ".tmp";
  await fs.writeFile(tmp, JSON.stringify([...registry.values()], null, 2), { mode: 0o600 });
  await fs.rename(tmp, registryPath);
}
function publicState(entry) {
  return { id:entry.id, status:entry.status, phone:entry.phone || null, qr:entry.qr || null,
    pairingCode:entry.pairingCode || null, lastError:entry.lastError || null,
    createdAt:entry.createdAt, updatedAt:entry.updatedAt };
}
function owns(id, ownerId) {
  const row = registry.get(safeId(id));
  return Boolean(row && row.ownerId === String(ownerId));
}
async function createSession(ownerId) {
  if (!ownerId || String(ownerId).length > 128) throw new Error("A valid owner ID is required.");
  await ensureRoot();
  const id = crypto.randomUUID();
  const row = { id, ownerId:String(ownerId), createdAt:new Date().toISOString() };
  registry.set(id, row); await saveRegistry();
  const entry = { ...row, status:"starting", updatedAt:new Date().toISOString(), qr:null, pairingCode:null, lastError:null };
  sessions.set(id, entry);
  startSocket(id).catch(error => setError(entry, error));
  return publicState(entry);
}
async function loadBaileys() {
  if (!baileysPromise) baileysPromise = import("@whiskeysockets/baileys");
  return baileysPromise;
}
async function startSocket(id) {
  const entry = sessions.get(id);
  if (!entry || entry.stopping || entry.socket) return;
  const baileys = await loadBaileys();
  const { state, saveCreds } = await baileys.useMultiFileAuthState(path.join(root, id));
  const sock = baileys.default({
    auth:state, logger:pino({ level:process.env.LOG_LEVEL || "info" }),
    printQRInTerminal:false, browser:["NOVARA","Chrome","1.0"],
    markOnlineOnConnect:false, syncFullHistory:false
  });
  entry.socket = sock;
  entry.status = state.creds.registered ? "connecting" : "waiting_for_scan";
  entry.updatedAt = new Date().toISOString();
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const message of messages || []) {
      try { await handleWhatsAppMessage(sock, message); }
      catch (error) { console.error("[NOVARA/WhatsApp]", id, error?.message || error); }
    }
  });
  sock.ev.on("connection.update", update => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) { entry.qr = qr; entry.status = "waiting_for_scan"; entry.updatedAt = new Date().toISOString(); }
    if (connection === "open") {
      entry.qr = null; entry.pairingCode = null; entry.status = "connected";
      entry.phone = sock.user?.id?.split(":")[0] || null; entry.updatedAt = new Date().toISOString();
      console.log("[NOVARA/WhatsApp] session connected", id);
    }
    if (connection === "close" && !entry.stopping) {
      entry.socket = null;
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === baileys.DisconnectReason.loggedOut) {
        entry.status = "logged_out"; entry.lastError = "WhatsApp logged this session out.";
        entry.updatedAt = new Date().toISOString(); return;
      }
      entry.status = "reconnecting"; entry.updatedAt = new Date().toISOString();
      const delay = Math.min(1000 * (2 ** (entry.retry || 0)), Number(process.env.WHATSAPP_RECONNECT_MAX_MS || 60000));
      entry.retry = (entry.retry || 0) + 1;
      clearTimeout(entry.reconnectTimer);
      entry.reconnectTimer = setTimeout(() => startSocket(id).catch(error => setError(entry,error)), delay);
    }
  });
}
function setError(entry,error) {
  entry.status="error"; entry.lastError=error?.message || String(error);
  entry.updatedAt=new Date().toISOString(); entry.socket=null;
  console.error("[NOVARA/WhatsApp] session error",entry.id,entry.lastError);
}
async function listSessions(ownerId) {
  await ensureRoot();
  const rows=[...registry.values()].filter(row=>row.ownerId===String(ownerId));
  return rows.map(row=>publicState(sessions.get(row.id) || { ...row,status:"offline",updatedAt:row.createdAt }));
}
async function getSession(id,ownerId) {
  await ensureRoot(); if (!owns(id,ownerId)) return null;
  const row=sessions.get(id) || registry.get(id);
  return row ? publicState(row.status ? row : { ...row,status:"offline",updatedAt:row.createdAt }) : null;
}
async function requestPairingCode(id,ownerId,phoneNumber) {
  await ensureRoot(); if (!owns(id,ownerId)) throw new Error("Session not found.");
  const entry=sessions.get(id);
  if (!entry?.socket) throw new Error("WhatsApp session is not ready. Wait a moment and retry.");
  if (!/^[1-9]\d{7,14}$/.test(String(phoneNumber))) throw new Error("Use international format with country code, digits only.");
  const code=await entry.socket.requestPairingCode(String(phoneNumber));
  entry.pairingCode=code; entry.qr=null; entry.status="waiting_for_pairing";
  entry.updatedAt=new Date().toISOString(); return publicState(entry);
}
async function deleteSession(id,ownerId) {
  await ensureRoot(); if (!owns(id,ownerId)) return false;
  const entry=sessions.get(id);
  if (entry) {
    entry.stopping=true; clearTimeout(entry.reconnectTimer);
    try { entry.socket?.end?.(new Error("Session disconnected by owner")); } catch {}
    sessions.delete(id);
  }
  registry.delete(id); await saveRegistry();
  await fs.rm(path.join(root,id),{recursive:true,force:true});
  return true;
}
async function restoreSessions() {\n  await ensureRoot();\n  for (const row of registry.values()) {\n    if (sessions.has(row.id)) continue;\n    const entry={...row,status:"starting",updatedAt:new Date().toISOString(),qr:null,pairingCode:null,lastError:null};\n    sessions.set(row.id,entry);\n    startSocket(row.id).catch(error=>setError(entry,error));\n  }\n  return sessions.size;\n}\nasync function stopAllSessions() {
  for (const entry of sessions.values()) {
    entry.stopping=true; clearTimeout(entry.reconnectTimer);
    try { entry.socket?.end?.(new Error("NOVARA shutdown")); } catch {}
  }
  sessions.clear();
}
module.exports={createSession,listSessions,getSession,requestPairingCode,deleteSession,restoreSessions,stopAllSessions};
