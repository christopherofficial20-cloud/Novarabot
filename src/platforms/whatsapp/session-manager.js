"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const database = require("../../services/database");
const { createNeonAuthState, migrateLegacyAuthDirectory } = require("../../services/whatsapp-auth-vault");
const pino = require("pino");
const { handleWhatsAppMessage, shouldProcessWhatsAppUpsert } = require("./command-handler");
const { handleWelcomeJoin } = require("../../features/community/welcome");
const { handleGoodbyeLeave } = require("../../features/community/goodbye");
const { handleAutoread } = require("../../features/utility/autoread");
const { handleAutotyping } = require("../../features/utility/autotyping");
const { incrementMessageCount } = require("../../features/community/topmembers");
const { handleAutoLike } = require("../../features/utility/autolike");
const { handleAutoStatus } = require("../../features/utility/autostatus");
const { rememberStatusMessage } = require("../../features/utility/savestatus");
const { handleViewOnceAlert } = require("../../features/utility/viewonce-alert");
const { handleDeletedMessage } = require("../../features/moderation/antidelete");
const { handleIncomingCalls } = require("../../features/moderation/anticall");

const root = path.resolve(process.env.WHATSAPP_SESSIONS_ROOT || "./sessions/whatsapp-multi");
const registryPath = path.join(root, "registry.json");
const sessions = new Map();
const registry = new Map();
let baileysPromise;
const PAIRING_COOLDOWN_MS = Math.max(15 * 60 * 1000, Number(process.env.WHATSAPP_PAIRING_COOLDOWN_MS || 15 * 60 * 1000));
const RATE_LIMIT_BACKOFF_MS = Math.max(15 * 60 * 1000, Number(process.env.WHATSAPP_RATE_LIMIT_RETRY_MS || 15 * 60 * 1000));

function safeId(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(value)) throw new Error("Invalid WhatsApp session ID.");
  return value;
}
function isRateLimited(error) {
  return error?.data === 429 || error?.output?.statusCode === 429 || error?.statusCode === 429;
}
function isPermanentStartupError(error) {
  const message = String(error?.message || error || "");
  return /WHATSAPP_AUTH_ENCRYPTION_KEY is required|must be a base64-encoded 32-byte key|Unsupported WhatsApp auth key version|checksum mismatch|migration marker does not match|auth verification missing file|Invalid legacy WhatsApp auth file path|unable to authenticate data|Unsupported state/i.test(message);
}
function selectActiveSessionRows(rows) {
  return (Array.isArray(rows) ? rows : []).filter(row => row && row.isActive === true);
}
function selectPrimarySession(rows, configuredId = process.env.WHATSAPP_PRIMARY_SESSION_ID) {
  const available = Array.isArray(rows) ? rows : [];
  if (!available.length) return null;
  const primaryId = String(configuredId || "").trim();
  if (!primaryId) {
    if (available.length === 1) return available[0];
    throw new Error("WHATSAPP_PRIMARY_SESSION_ID must be configured when multiple WhatsApp sessions exist; refusing to start multiple sessions.");
  }
  const primary = available.find(row => String(row?.id || "") === primaryId);
  if (!primary) {
    throw new Error("Configured primary WhatsApp session is not present in the session registry; refusing to start any session.");
  }
  return primary;
}
function getReconnectDelay(retry, rateLimited = false) {
  if (rateLimited) return RATE_LIMIT_BACKOFF_MS;
  const maximum = Math.max(5000, Number(process.env.WHATSAPP_RECONNECT_MAX_MS || 60000));
  return Math.min(5000 * (2 ** Math.max(0, Number(retry) || 0)), maximum);
}
function scheduleReconnect(id, entry, error) {
  if (!entry || entry.stopping || isPermanentStartupError(error)) return false;
  clearTimeout(entry.reconnectTimer);
  const attempt = Number(entry.retry) || 0;
  const delay = getReconnectDelay(attempt, isRateLimited(error));
  entry.retry = attempt + 1;
  entry.status = "reconnecting";
  entry.lastError = error?.message || "WhatsApp connection closed; retry scheduled.";
  entry.updatedAt = new Date().toISOString();
  console.warn("[NOVARA/WhatsApp] reconnect scheduled", {
    sessionId: id, attempt: entry.retry, delayMs: delay,
    reason: error?.message || "connection closed"
  });
  entry.reconnectTimer = setTimeout(() => {
    entry.reconnectTimer = null;
    startSocket(id);
  }, delay);
  return true;
}
async function getDirectoryBytes(directory) {
  let total = 0;
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) total += await getDirectoryBytes(fullPath);
    else if (entry.isFile()) total += (await fs.stat(fullPath)).size;
  }
  return total;
}

async function getAvailableBytes() {
  const stats = await fs.statfs(root);
  return Number(stats.bavail) * Number(stats.bsize);
}

async function migrateLegacySessions() {
  // The mounted Railway volume is authoritative. Migrate only missing account
  // folders, atomically, with a free-space reserve. Never overwrite or delete
  // source or destination session data.
  if (!process.env.WHATSAPP_SESSIONS_ROOT) return 0;
  const legacyRoot = path.resolve("./sessions/whatsapp-multi");
  if (legacyRoot === root) return 0;

  let legacyRows = [];
  try {
    const parsed = JSON.parse(await fs.readFile(path.join(legacyRoot, "registry.json"), "utf8"));
    if (Array.isArray(parsed)) legacyRows = parsed.filter(row =>
      row && /^[a-zA-Z0-9_-]{8,80}$/.test(String(row.id || "")) &&
      typeof row.ownerId === "string" && row.ownerId.length > 0
    );
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    if (error instanceof SyntaxError) console.error("[NOVARA/WhatsApp] legacy registry is invalid; preserving it without migration.");
  }

  let copied = 0;
  let skippedForSpace = 0;
  const availableSessionIds = new Set();
  for (const row of legacyRows) {
    const source = path.join(legacyRoot, row.id);
    const destination = path.join(root, row.id);
    const tempDestination = path.join(root, `.migration-${row.id}-${crypto.randomUUID()}.tmp`);
    try {
      await fs.access(source);
      try {
        await fs.access(destination);
        availableSessionIds.add(row.id);
        continue;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }

      let requiredBytes;
      try {
        requiredBytes = await getDirectoryBytes(source);
      } catch (error) {
        if (error.code === "ENOENT") continue;
        throw error;
      }
      const availableBytes = await getAvailableBytes();
      const safetyReserveBytes = 16 * 1024 * 1024;
      if (availableBytes < requiredBytes + safetyReserveBytes) {
        skippedForSpace += 1;
        console.warn("[NOVARA/WhatsApp] skipped legacy account migration: insufficient free volume space", {
          sessionId: row.id, requiredBytes, availableBytes, safetyReserveBytes
        });
        continue;
      }

      try {
        await fs.cp(source, tempDestination, { recursive: true, errorOnExist: true, force: false });
        try {
          await fs.access(destination);
          await fs.rm(tempDestination, { recursive: true, force: true });
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
          await fs.rename(tempDestination, destination);
          availableSessionIds.add(row.id);
          copied += 1;
        }
      } catch (error) {
        await fs.rm(tempDestination, { recursive: true, force: true }).catch(() => {});
        if (error.code === "ENOSPC") {
          skippedForSpace += 1;
          console.warn("[NOVARA/WhatsApp] legacy account copy ran out of space; source preserved and migration skipped", { sessionId: row.id });
          continue;
        }
        throw error;
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  const targetRegistry = new Map();
  try {
    const rows = JSON.parse(await fs.readFile(registryPath, "utf8"));
    if (Array.isArray(rows)) {
      for (const row of rows) if (row?.id && row?.ownerId) targetRegistry.set(row.id, row);
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  for (const row of legacyRows) {
    // Do not register an account whose auth directory could not be migrated.
    if (availableSessionIds.has(row.id) && !targetRegistry.has(row.id)) targetRegistry.set(row.id, row);
  }

  const registryChanged = targetRegistry.size > 0 && (() => {
    try { return JSON.stringify([...targetRegistry.values()]) !== JSON.stringify(JSON.parse(require("node:fs").readFileSync(registryPath, "utf8"))); }
    catch (error) { return error.code === "ENOENT"; }
  })();
  if (registryChanged) {
    const registryContent = JSON.stringify([...targetRegistry.values()], null, 2);
    const tmp = registryPath + `.migration-${process.pid}.tmp`;
    const availableBytes = await getAvailableBytes();
    if (availableBytes >= Buffer.byteLength(registryContent) + 1024 * 1024) {
      try {
        await fs.writeFile(tmp, registryContent, { mode: 0o600, flag: "wx" });
        await fs.rename(tmp, registryPath);
      } catch (error) {
        await fs.rm(tmp, { force: true }).catch(() => {});
        if (error.code !== "ENOSPC") throw error;
        console.warn("[NOVARA/WhatsApp] skipped legacy registry migration because the volume has insufficient free space; existing registry preserved.");
      }
    } else {
      console.warn("[NOVARA/WhatsApp] skipped legacy registry migration because the volume has insufficient free space; existing registry preserved.");
    }
  }

  if (copied || legacyRows.length || skippedForSpace) {
    console.log("[NOVARA/WhatsApp] safe persistent session migration checked", {
      accountFoldersCopied: copied, accountFoldersSkippedForSpace: skippedForSpace,
      registryEntriesAvailable: legacyRows.length
    });
  }
  return copied;
}
async function ensureRoot() {
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  await migrateLegacySessions();
  try {
    const rows = JSON.parse(await fs.readFile(registryPath, "utf8"));
    for (const row of rows) if (row?.id && row?.ownerId) registry.set(row.id, row);
  } catch (error) { if (error.code !== "ENOENT") throw error; }

  // Neon mirrors account ownership metadata only. Baileys auth keys stay on
  // the Railway persistent volume and are never uploaded to Postgres.
  try {
    const remoteRows = await database.loadWhatsAppRegistry();
    let recovered = false;
    for (const row of remoteRows) {
      if (!row?.id || !row?.ownerId || registry.has(row.id)) continue;
      try {
        await fs.access(path.join(root, row.id));
        registry.set(row.id, { id: row.id, ownerId: row.ownerId, createdAt: row.createdAt, isActive: Boolean(row.isActive) });
        recovered = true;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    if (recovered) {
      const tmp = registryPath + ".neon-recovery.tmp";
      await fs.writeFile(tmp, JSON.stringify([...registry.values()], null, 2), { mode: 0o600 });
      await fs.rename(tmp, registryPath);
      console.log("[NOVARA/DB] recovered WhatsApp registry metadata from Neon; session files remain on Railway.");
    }
    await database.syncWhatsAppRegistry([...registry.values()]);
  } catch (error) {
    console.warn("[NOVARA/DB] Neon registry sync unavailable; Railway volume remains authoritative:", error?.message || error);
  }
}
async function saveRegistry() {
  const tmp = registryPath + ".tmp";
  await fs.writeFile(tmp, JSON.stringify([...registry.values()], null, 2), { mode: 0o600 });
  await fs.rename(tmp, registryPath);
  try {
    await database.syncWhatsAppRegistry([...registry.values()]);
  } catch (error) {
    console.warn("[NOVARA/DB] registry mirror failed; local Railway registry is preserved:", error?.message || error);
  }
}
function publicState(entry) {
  return { id:entry.id, status:entry.status, phone:entry.phone || null, qr:entry.qr || null,
    pairingCode:entry.pairingCode || null, lastError:entry.lastError || null,
    createdAt:entry.createdAt, updatedAt:entry.updatedAt };
}
function filterOwnedSessionRows(rows, ownerId) {
  const owner = String(ownerId);
  return (Array.isArray(rows) ? rows : []).filter(row => row && row.ownerId === owner);
}
function ownsSessionRow(rows, id, ownerId) {
  const safeSessionId = safeId(id);
  return filterOwnedSessionRows(rows, ownerId).some(row => row.id === safeSessionId);
}
function owns(id, ownerId) {
  return ownsSessionRow([...registry.values()], id, ownerId);
}
async function createSession(ownerId) {
  if (!ownerId || String(ownerId).length > 128) throw new Error("A valid owner ID is required.");
  await ensureRoot();
  const owner = String(ownerId);
  const activeForOwner = [...registry.values()].some(row => row.ownerId === owner && row.isActive);
  const startingForOwner = [...sessions.values()].some(entry => entry.ownerId === owner && Boolean(entry.socket || entry.startPromise || entry.reconnectTimer));
  if (activeForOwner || startingForOwner) throw new Error("This account already has an active WhatsApp session. Disconnect it before adding another.");
  const maxActive = Math.max(1, Math.min(20, Number(process.env.WHATSAPP_MAX_ACTIVE_SESSIONS || 5)));
  const activeCount = [...registry.values()].filter(row => row.isActive).length;
  if (activeCount >= maxActive) throw new Error("NOVARA has reached its configured active WhatsApp session limit. Contact the administrator.");
  const id = crypto.randomUUID();
  const row = { id, ownerId:owner, createdAt:new Date().toISOString(), isActive:true };
  registry.set(id, row); await saveRegistry();
  const entry = { ...row, status:"starting", updatedAt:new Date().toISOString(), qr:null, pairingCode:null, lastError:null, lastPairingAttemptAt:0, retry:0 };
  sessions.set(id, entry);
  startSocket(id).catch(error => setError(entry, error));
  return publicState(entry);
}
async function loadBaileys() {
  if (!baileysPromise) baileysPromise = import("@whiskeysockets/baileys");
  return baileysPromise;
}
function startSocket(id) {
  const entry = sessions.get(id);
  if (!entry || entry.stopping || entry.socket) return Promise.resolve();
  if (entry.startPromise) return entry.startPromise;
  clearTimeout(entry.reconnectTimer);
  entry.reconnectTimer = null;
  console.info("[NOVARA/WhatsApp] connection attempt started", {
    sessionId: id, attempt: (Number(entry.retry) || 0) + 1
  });
  entry.startPromise = startSocketInternal(id)
    .catch(error => {
      setError(entry, error);
      if (isPermanentStartupError(error)) {
        console.error("[NOVARA/WhatsApp] automatic reconnect paused; auth/configuration needs attention", {
          sessionId: id, message: error?.message || String(error)
        });
      } else {
        scheduleReconnect(id, entry, error);
      }
    })
    .finally(() => { entry.startPromise = null; });
  return entry.startPromise;
}

async function startSocketInternal(id) {
  const entry = sessions.get(id);
  if (!entry || entry.stopping || entry.socket) return;
  const baileys = await loadBaileys();
  const legacyDirectory = path.join(root, id);
  let authState;
  if (process.env.WHATSAPP_AUTH_STORAGE === "neon") {
    const migration = await migrateLegacyAuthDirectory({ sessionId: id, legacyDirectory });
    if (!migration.alreadyMigrated) {
      console.log("[NOVARA/DB] copied WhatsApp auth files to encrypted Neon storage", {
        sessionId: id, fileCount: migration.fileCount, totalBytes: migration.totalBytes
      });
    }
    authState = await createNeonAuthState({ sessionId: id, legacyDirectory, baileys });
    console.info("[NOVARA/WhatsApp] encrypted Neon auth state loaded", {
      sessionId: id, registered: Boolean(authState.state?.creds?.registered)
    });
  } else {
    authState = await baileys.useMultiFileAuthState(legacyDirectory);
  }
  if (!entry || entry.stopping || sessions.get(id) !== entry) return;
  const { state, saveCreds } = authState;
  const sock = baileys.default({
    auth:state, logger:pino({ level:process.env.LOG_LEVEL || "info" }),
    printQRInTerminal:false, browser:["NOVARA","Chrome","1.0"],
    markOnlineOnConnect:false, syncFullHistory:false
  });
  entry.socket = sock;
  entry.status = state.creds.registered ? "connecting" : "waiting_for_scan";
  entry.updatedAt = new Date().toISOString();
  // Baileys emits creds.update asynchronously. A full Railway volume can make
  // saveCreds reject with ENOSPC; never let that rejection crash the whole bot.
  // Keep all existing session files untouched and expose the storage failure.
  sock.ev.on("creds.update", async () => {
    try {
      await saveCreds();
      if (entry.storageWriteFailed) {
        entry.storageWriteFailed = false;
        if (entry.status === "storage_error") {
          entry.status = entry.socket === sock && sock.user?.id
            ? "connected"
            : (state.creds.registered ? "connecting" : "waiting_for_scan");
        }
      }
    } catch (error) {
      const code = error?.code || error?.cause?.code;
      entry.storageWriteFailed = true;
      entry.status = code === "ENOSPC" || code === "EDQUOT" ? "storage_error" : "error";
      entry.lastError = code === "ENOSPC" || code === "EDQUOT"
        ? "WhatsApp storage is full. Free space or increase the Railway volume before pairing or saving session changes."
        : (error?.message || "Could not persist WhatsApp credentials.");
      entry.updatedAt = new Date().toISOString();
      console.error("[NOVARA/WhatsApp] credential persistence failed; session data was not deleted", {
        sessionId: id, code: code || "UNKNOWN", message: error?.message || String(error)
      });
    }
  });
  sock.ev.on("call", calls => handleIncomingCalls(sock, calls, id).catch(error => console.error("[NOVARA/Anticall]", error?.message || error)));
  sock.ev.on("group-participants.update", async update => {
    try {
      if (update.action === "add") await handleWelcomeJoin(sock, update.id, update.participants);
      if (update.action === "remove") await handleGoodbyeLeave(sock, update.id, update.participants);
    } catch (error) { console.error("[NOVARA/WhatsApp] group event failed", error?.message || error); }
  });
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    for (const message of messages || []) {
      try {
        // In multi-session mode, process fresh outgoing append events too.
        // Baileys uses append for messages sent by the connected account,
        // including commands typed in its own "Message yourself" chat.
        // The helper rejects stale append history to prevent command replay.
        if (!shouldProcessWhatsAppUpsert(type, message)) continue;
        if (await handleDeletedMessage(sock, message, id)) continue;
        if (await handleViewOnceAlert(sock, message)) continue;
        rememberStatusMessage(message);
        await handleAutoStatus(sock, message, id);
        incrementMessageCount(message);
        await handleAutoLike(sock, message);
        await handleAutotyping(sock, message);
        await handleAutoread(sock, message);
        await handleWhatsAppMessage(sock, message, { sessionId: id });
      } catch (error) { console.error("[NOVARA/WhatsApp]", id, error?.message || error); }
    }
  });
  sock.ev.on("connection.update", update => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) { entry.qr = qr; entry.pairingCode = null; entry.status = "waiting_for_scan"; entry.updatedAt = new Date().toISOString(); }
    if (connection === "open") {
      clearTimeout(entry.reconnectTimer); entry.reconnectTimer = null;
      entry.qr = null; entry.pairingCode = null; entry.status = "connected";
      entry.phone = sock.user?.id?.split(":")[0] || null; entry.updatedAt = new Date().toISOString(); entry.retry = 0;
      console.log("[NOVARA/WhatsApp] session connected", id);
    }
    if (connection === "close" && !entry.stopping) {
      entry.socket = null;
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === baileys.DisconnectReason.loggedOut) {
        entry.status = "logged_out"; entry.lastError = "WhatsApp logged this session out.";
        entry.isActive = false;
        const stored = registry.get(id);
        if (stored) { stored.isActive = false; saveRegistry().catch(error => console.error("[NOVARA/DB] could not persist logged-out session state:", error?.message || error)); }
        entry.updatedAt = new Date().toISOString(); return;
      }
      scheduleReconnect(id, entry, lastDisconnect?.error || new Error("WhatsApp connection closed."));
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
  const rows=filterOwnedSessionRows([...registry.values()], ownerId);
  return rows.map(row=>publicState(sessions.get(row.id) || { ...row,status:"offline",updatedAt:row.createdAt }));
}
async function listAllSessionSummaries() {
  await ensureRoot();
  return [...registry.values()].map(row => {
    const entry=sessions.get(row.id) || { ...row,status:"offline",updatedAt:row.createdAt };
    return { id:entry.id, ownerId:row.ownerId, phone:entry.phone || null,
      status:entry.status || "offline", isActive:Boolean(row.isActive),
      createdAt:entry.createdAt, updatedAt:entry.updatedAt,
      lastError:entry.lastError || null };
  });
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
  if (entry.status === "connected") throw new Error("This WhatsApp session is already connected.");
  if (!/^[1-9]\d{7,14}$/.test(String(phoneNumber))) throw new Error("Use international format with country code, digits only.");
  const now=Date.now();
  const elapsed=now-(entry.lastPairingAttemptAt||0);
  if(elapsed<PAIRING_COOLDOWN_MS) throw new Error("Pairing cooldown active. Wait at least 15 minutes before requesting another code.");
  entry.lastPairingAttemptAt=now;
  try {
    const code=await entry.socket.requestPairingCode(String(phoneNumber));
    entry.pairingCode=code; entry.qr=null; entry.status="waiting_for_pairing";
    entry.updatedAt=new Date().toISOString(); return publicState(entry);
  } catch(error) {
    entry.status="waiting_for_scan";
    entry.lastError=isRateLimited(error) ? "WhatsApp rate-limited pairing. Wait at least 15 minutes before retrying." : (error?.message||"Pairing request failed.");
    entry.updatedAt=new Date().toISOString();
    throw new Error(entry.lastError);
  }
}
async function disconnectSession(id,ownerId) {
  await ensureRoot();
  if (!owns(id,ownerId)) return false;
  const row=registry.get(id);
  if (!row) return false;
  const entry=sessions.get(id);
  if (entry) {
    entry.stopping=true;
    clearTimeout(entry.reconnectTimer);
    entry.reconnectTimer=null;
    try { entry.socket?.end?.(new Error("WhatsApp disconnected by owner; authentication data preserved.")); } catch {}
    entry.socket=null;
    entry.status="disconnected";
    entry.qr=null;
    entry.pairingCode=null;
    entry.updatedAt=new Date().toISOString();
    sessions.delete(id);
  }
  registry.set(id,{...row,isActive:false,status:"disconnected",updatedAt:new Date().toISOString()});
  await saveRegistry();
  return true;
}
async function deleteSession(id,ownerId) {
  await ensureRoot(); if (!owns(id,ownerId)) return false;
  const entry=sessions.get(id);
  if (entry) {
    entry.stopping=true; clearTimeout(entry.reconnectTimer);
    try { entry.socket?.end?.(new Error("Session deletion confirmed by owner")); } catch {}
  }
  try {
    // Commit the Neon deletion first. If it fails, local registry and auth files
    // remain intact so the owner can retry without losing the session data.
    await database.deleteWhatsAppSessionData(id);
  } catch (error) {
    if (entry) {
      entry.status="disconnected";
      entry.stopping=true;
      sessions.delete(id);
    }
    const row=registry.get(id);
    if (row) { registry.set(id,{...row,isActive:false}); await saveRegistry(); }
    console.error("[NOVARA/DB] permanent WhatsApp session deletion was not committed; local auth data preserved:", error?.message || error);
    throw error;
  }
  if (entry) sessions.delete(id);
  registry.delete(id);
  await saveRegistry();
  await fs.rm(path.join(root,id),{recursive:true,force:true});
  return true;
}
async function restoreSessions() {
  await ensureRoot();
  const rows = [...registry.values()];
  const activeRows = selectActiveSessionRows(rows);
  for (const row of activeRows) {
    if (sessions.has(row.id)) continue;
    const entry={...row,status:"starting",updatedAt:new Date().toISOString(),qr:null,pairingCode:null,lastError:null,lastPairingAttemptAt:0,retry:0};
    sessions.set(row.id,entry);
    startSocket(row.id).catch(error=>setError(entry,error));
  }
  console.info("[NOVARA/WhatsApp] restored active user sessions", {
    activeSessionCount: activeRows.length, dormantSessionCount: rows.length-activeRows.length
  });
  return activeRows.length;
}
async function stopAllSessions() {
  for (const entry of sessions.values()) {
    entry.stopping=true; clearTimeout(entry.reconnectTimer);
    try { entry.socket?.end?.(new Error("NOVARA shutdown")); } catch {}
  }
  sessions.clear();
}
module.exports={createSession,listSessions,listAllSessionSummaries,getSession,requestPairingCode,disconnectSession,deleteSession,restoreSessions,stopAllSessions,getReconnectDelay,isPermanentStartupError,selectPrimarySession,selectActiveSessionRows,filterOwnedSessionRows,ownsSessionRow};
