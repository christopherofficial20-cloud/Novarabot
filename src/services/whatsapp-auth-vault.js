"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const database = require("./database");

const KEY_BYTES = 32;
const NONCE_BYTES = 12;
const KEY_VERSION = 1;

function getEncryptionKey(value = process.env.WHATSAPP_AUTH_ENCRYPTION_KEY) {
  if (!value) throw new Error("WHATSAPP_AUTH_ENCRYPTION_KEY is required before using the Neon WhatsApp auth vault.");
  const key = Buffer.from(String(value), "base64");
  if (key.length !== KEY_BYTES) {
    throw new Error("WHATSAPP_AUTH_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  }
  return key;
}

function encryptText(plainText, key = getEncryptionKey(), aad) {
  const nonce = crypto.randomBytes(NONCE_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce);
  if (aad) cipher.setAAD(Buffer.from(aad));
  const ciphertext = Buffer.concat([cipher.update(String(plainText), "utf8"), cipher.final()]);
  return { ciphertext, nonce, authTag: cipher.getAuthTag(), keyVersion: KEY_VERSION };
}

function decryptText(record, key = getEncryptionKey(), aad) {
  if (Number(record.keyVersion) !== KEY_VERSION) {
    throw new Error(`Unsupported WhatsApp auth key version: ${record.keyVersion}`);
  }
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, record.nonce);
  if (aad) decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(record.authTag);
  return Buffer.concat([decipher.update(record.ciphertext), decipher.final()]).toString("utf8");
}

function authFileName(type, id) {
  return `${String(type)}-${String(id)}.json`.replace(/\//g, "__").replace(/:/g, "-");
}

function resolveLegacyFile(directory, fileName) {
  const root = path.resolve(directory);
  const target = path.resolve(root, fileName);
  if (!target.startsWith(root + path.sep)) throw new Error("Invalid legacy WhatsApp auth file path.");
  return target;
}

function encryptRecord(sessionId, fileName, rawText, isDeleted = false, key = getEncryptionKey()) {
  const aad = `${String(sessionId)}\0${fileName}\0${KEY_VERSION}`;
  const encrypted = encryptText(rawText, key, aad);
  return {
    sessionId: String(sessionId),
    fileName,
    ciphertext: encrypted.ciphertext,
    nonce: encrypted.nonce,
    authTag: encrypted.authTag,
    keyVersion: encrypted.keyVersion,
    isDeleted
  };
}

async function readLegacyText(directory, fileName) {
  try {
    return await fs.readFile(resolveLegacyFile(directory, fileName), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function createNeonAuthState({ sessionId, legacyDirectory, baileys }) {
  if (!sessionId || !legacyDirectory || !baileys?.useMultiFileAuthState || !baileys?.BufferJSON) {
    throw new Error("sessionId, legacyDirectory, and Baileys auth utilities are required.");
  }
  const key = getEncryptionKey();
  const legacy = await baileys.useMultiFileAuthState(legacyDirectory);

  async function loadRows(fileNames) {
    const rows = await database.loadWhatsAppAuthFiles(sessionId, fileNames);
    return new Map(rows.map(row => [row.fileName, row]));
  }

  async function storeRaw(fileName, rawText, isDeleted = false) {
    await database.saveWhatsAppAuthFiles(sessionId, [encryptRecord(sessionId, fileName, rawText, isDeleted, key)]);
  }

  async function readRaw(fileName, rows) {
    const row = rows.get(fileName);
    if (row) {
      if (row.isDeleted) return null;
      return decryptText(row, key, `${String(sessionId)}\0${fileName}\0${KEY_VERSION}`);
    }
    const legacyText = await readLegacyText(legacyDirectory, fileName);
    if (legacyText !== null) await storeRaw(fileName, legacyText);
    return legacyText;
  }

  const credsRows = await loadRows(["creds.json"]);
  let credsText = await readRaw("creds.json", credsRows);
  if (credsText === null) {
    credsText = JSON.stringify(legacy.state.creds, baileys.BufferJSON.replacer);
    await storeRaw("creds.json", credsText);
  }
  const creds = JSON.parse(credsText, baileys.BufferJSON.reviver);

  const keys = {
    get: async (type, ids) => {
      const names = ids.map(id => authFileName(type, id));
      const rows = await loadRows(names);
      const result = {};
      const missing = [];
      for (let index = 0; index < ids.length; index += 1) {
        const name = names[index];
        if (rows.has(name)) {
          const raw = await readRaw(name, rows);
          result[ids[index]] = raw === null ? null : JSON.parse(raw, baileys.BufferJSON.reviver);
        } else {
          missing.push(ids[index]);
        }
      }
      if (missing.length) {
        const legacyValues = await legacy.state.keys.get(type, missing);
        const writes = [];
        for (const id of missing) {
          const value = legacyValues[id] ?? null;
          result[id] = value;
          if (value !== null) {
            writes.push(encryptRecord(
              sessionId,
              authFileName(type, id),
              JSON.stringify(value, baileys.BufferJSON.replacer)
            ));
          }
        }
        if (writes.length) await database.saveWhatsAppAuthFiles(sessionId, writes);
      }
      if (type === "app-state-sync-key") {
        const AppStateSyncKeyData = baileys.proto?.Message?.AppStateSyncKeyData;
        if (!AppStateSyncKeyData?.fromObject) throw new Error("Baileys AppStateSyncKeyData.fromObject is unavailable; refusing to load potentially invalid app-state keys.");
        for (const id of ids) {
          if (result[id]) result[id] = AppStateSyncKeyData.fromObject(result[id]);
        }
      }
      return result;
    },
    set: async data => {
      const writes = [];
      for (const type of Object.keys(data || {})) {
        const values = data[type] || {};
        for (const id of Object.keys(values)) {
          const value = values[id];
          writes.push(value == null
            ? encryptRecord(sessionId, authFileName(type, id), "", true, key)
            : encryptRecord(sessionId, authFileName(type, id), JSON.stringify(value, baileys.BufferJSON.replacer), false, key));
        }
      }
      if (writes.length) await database.saveWhatsAppAuthFiles(sessionId, writes);
    }
  };

  return {
    state: { creds, keys },
    saveCreds: async () => {
      await storeRaw("creds.json", JSON.stringify(creds, baileys.BufferJSON.replacer));
    }
  };
}

/**
 * Copies every regular *.json file in a Baileys session directory to Neon.
 * It never deletes or modifies the source files. Run only while that session's
 * WhatsApp socket is stopped, so the copied file set is consistent.
 */
async function migrateLegacyAuthDirectory({ sessionId, legacyDirectory }) {
  const key = getEncryptionKey();
  const previous = await database.loadWhatsAppAuthMigrationState(sessionId);
  if (previous) {
    const count = await database.countWhatsAppAuthFiles(sessionId);
    // This marker is the immutable snapshot of the original legacy-directory
    // copy. Baileys may add or update auth rows after migration, so a current
    // row count greater than the snapshot is expected and must not rewrite the
    // original checksum. Only a lower count indicates missing migrated rows.
    if (count < Number(previous.fileCount)) {
      throw new Error("Existing Neon auth migration marker does not match the stored file count; refusing to skip migration.");
    }
    return { ...previous, alreadyMigrated: true };
  }

  await fs.mkdir(legacyDirectory, { recursive: true, mode: 0o700 });
  const entries = await fs.readdir(legacyDirectory, { withFileTypes: true });
  const names = entries
    .filter(entry => entry.isFile() && entry.name.endsWith(".json"))
    .map(entry => entry.name)
    .sort();
  const manifest = crypto.createHash("sha256");
  let totalBytes = 0;
  let fileCount = 0;
  let batch = [];

  for (const fileName of names) {
    const fullPath = resolveLegacyFile(legacyDirectory, fileName);
    const raw = await fs.readFile(fullPath);
    manifest.update(fileName);
    manifest.update("\0");
    manifest.update(raw);
    totalBytes += raw.length;
    fileCount += 1;
    batch.push(encryptRecord(sessionId, fileName, raw.toString("utf8"), false, key));
    if (batch.length >= 500) {
      await database.saveWhatsAppAuthFiles(sessionId, batch);
      batch = [];
    }
  }
  if (batch.length) await database.saveWhatsAppAuthFiles(sessionId, batch);

  const storedCount = await database.countWhatsAppAuthFiles(sessionId);
  if (storedCount < fileCount) {
    throw new Error(`Neon auth copy incomplete: expected at least ${fileCount} files, found ${storedCount}.`);
  }

  const expectedManifest = manifest.digest("hex");
  const verification = crypto.createHash("sha256");
  for (let offset = 0; offset < names.length; offset += 500) {
    const chunk = names.slice(offset, offset + 500);
    const rows = await database.loadWhatsAppAuthFiles(sessionId, chunk);
    const byName = new Map(rows.map(row => [row.fileName, row]));
    for (const fileName of chunk) {
      const row = byName.get(fileName);
      if (!row || row.isDeleted) throw new Error(`Neon auth verification missing file: ${fileName}`);
      const raw = Buffer.from(decryptText(row, key, `${String(sessionId)}\0${fileName}\0${KEY_VERSION}`), "utf8");
      verification.update(fileName);
      verification.update("\0");
      verification.update(raw);
    }
  }
  const verifiedManifest = verification.digest("hex");
  if (verifiedManifest !== expectedManifest) {
    throw new Error("Neon auth verification checksum mismatch; original session files were preserved.");
  }

  const state = {
    fileCount,
    totalBytes,
    manifestSha256: expectedManifest
  };
  await database.saveWhatsAppAuthMigrationState(sessionId, state);
  return { ...state, alreadyMigrated: false };
}

module.exports = {
  getEncryptionKey,
  encryptText,
  decryptText,
  authFileName,
  createNeonAuthState,
  migrateLegacyAuthDirectory
};
