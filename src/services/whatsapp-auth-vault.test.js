"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const database = require("./database");
const {
  getEncryptionKey,
  encryptText,
  decryptText,
  authFileName,
  createNeonAuthState,
  migrateLegacyAuthDirectory
} = require("./whatsapp-auth-vault");

test("encrypts and decrypts auth JSON with AES-256-GCM", () => {
  const key = Buffer.alloc(32, 7);
  const plaintext = JSON.stringify({ registered: true, bytes: Buffer.from("session-key") });
  const encrypted = encryptText(plaintext, key);
  assert.notEqual(encrypted.ciphertext.toString("utf8"), plaintext);
  assert.equal(decryptText(encrypted, key), plaintext);
});

test("rejects modified ciphertext", () => {
  const key = Buffer.alloc(32, 3);
  const encrypted = encryptText("secret", key);
  encrypted.ciphertext[0] ^= 1;
  assert.throws(() => decryptText(encrypted, key));
});

test("requires a 32-byte base64 encryption key", () => {
  assert.throws(() => getEncryptionKey("not-a-valid-key"), /32-byte key/);
  assert.equal(getEncryptionKey(Buffer.alloc(32, 9).toString("base64")).length, 32);
});

test("uses Baileys-compatible auth file names", () => {
  assert.equal(authFileName("session", "abc:def/ghi"), "session-abc-def__ghi.json");
});

test("loads legacy keys into the encrypted vault and honors deletion tombstones", async () => {
  const original = {
    load: database.loadWhatsAppAuthFiles,
    save: database.saveWhatsAppAuthFiles
  };
  const stored = new Map();
  const previousKey = process.env.WHATSAPP_AUTH_ENCRYPTION_KEY;
  process.env.WHATSAPP_AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 11).toString("base64");
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "novara-auth-vault-"));
  const creds = { registered: true, secret: Buffer.from("credential") };
  const replacer = (_key, value) => Buffer.isBuffer(value)
    ? { type: "Buffer", data: value.toString("base64") }
    : value;
  const reviver = (_key, value) => value?.type === "Buffer"
    ? Buffer.from(value.data, "base64")
    : value;
  const legacyKey = { keyData: Buffer.from("signal-key") };
  try {
    await fs.writeFile(path.join(directory, "creds.json"), JSON.stringify(creds, replacer));
    database.loadWhatsAppAuthFiles = async (_sessionId, names) =>
      names.filter(name => stored.has(name)).map(name => stored.get(name));
    database.saveWhatsAppAuthFiles = async (_sessionId, rows) => {
      for (const row of rows) stored.set(row.fileName, row);
      return rows.length;
    };
    const baileys = {
      BufferJSON: { replacer, reviver },
      proto: { Message: { AppStateSyncKeyData: { fromObject: value => ({ ...value, hydrated: true }) } } },
      useMultiFileAuthState: async () => ({
        state: {
          creds,
          keys: { get: async (_type, ids) => Object.fromEntries(ids.map(id => [id, legacyKey])) }
        },
        saveCreds: async () => {}
      })
    };
    const auth = await createNeonAuthState({ sessionId: "session-12345678", legacyDirectory: directory, baileys });
    assert.equal(auth.state.creds.registered, true);
    assert.deepEqual(auth.state.creds.secret, Buffer.from("credential"));
    const loaded = await auth.state.keys.get("session", ["device-1"]);
    assert.deepEqual(loaded["device-1"], legacyKey);
    assert.ok(stored.has("session-device-1.json"));
    await auth.state.keys.set({ session: { "device-1": null } });
    const deleted = await auth.state.keys.get("session", ["device-1"]);
    assert.equal(deleted["device-1"], null);
    assert.equal(stored.get("session-device-1.json").isDeleted, true);
    auth.state.creds.registered = false;
    await auth.saveCreds();
    assert.equal(stored.has("creds.json"), true);
  } finally {
    database.loadWhatsAppAuthFiles = original.load;
    database.saveWhatsAppAuthFiles = original.save;
    if (previousKey === undefined) delete process.env.WHATSAPP_AUTH_ENCRYPTION_KEY;
    else process.env.WHATSAPP_AUTH_ENCRYPTION_KEY = previousKey;
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("copies legacy auth files to Neon with checksum verification and preserves source files", async () => {
  const original = {
    load: database.loadWhatsAppAuthFiles,
    save: database.saveWhatsAppAuthFiles,
    count: database.countWhatsAppAuthFiles,
    loadMigration: database.loadWhatsAppAuthMigrationState,
    saveMigration: database.saveWhatsAppAuthMigrationState
  };
  const stored = new Map();
  let migrationState = null;
  const previousKey = process.env.WHATSAPP_AUTH_ENCRYPTION_KEY;
  process.env.WHATSAPP_AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 13).toString("base64");
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "novara-auth-migrate-"));
  try {
    const files = {
      "creds.json": JSON.stringify({ registered: true }),
      "session-device-1.json": JSON.stringify({ key: "value" })
    };
    for (const [name, value] of Object.entries(files)) await fs.writeFile(path.join(directory, name), value);
    database.loadWhatsAppAuthMigrationState = async () => migrationState;
    database.saveWhatsAppAuthMigrationState = async (_id, state) => { migrationState = state; };
    database.saveWhatsAppAuthFiles = async (_id, rows) => {
      for (const row of rows) stored.set(row.fileName, row);
      return rows.length;
    };
    database.countWhatsAppAuthFiles = async () => stored.size;
    database.loadWhatsAppAuthFiles = async (_id, names) =>
      names.filter(name => stored.has(name)).map(name => stored.get(name));
    const result = await migrateLegacyAuthDirectory({ sessionId: "session-12345678", legacyDirectory: directory });
    assert.equal(result.fileCount, 2);
    assert.equal(stored.size, 2);
    assert.ok(migrationState.manifestSha256);
    for (const [name, value] of Object.entries(files)) {
      assert.equal(await fs.readFile(path.join(directory, name), "utf8"), value);
    }
  } finally {
    database.loadWhatsAppAuthFiles = original.load;
    database.saveWhatsAppAuthFiles = original.save;
    database.countWhatsAppAuthFiles = original.count;
    database.loadWhatsAppAuthMigrationState = original.loadMigration;
    database.saveWhatsAppAuthMigrationState = original.saveMigration;
    if (previousKey === undefined) delete process.env.WHATSAPP_AUTH_ENCRYPTION_KEY;
    else process.env.WHATSAPP_AUTH_ENCRYPTION_KEY = previousKey;
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("installed Baileys exposes the auth serialization and app-state hydration helpers", async () => {
  const baileys = await import("@whiskeysockets/baileys");
  assert.equal(typeof baileys.BufferJSON?.replacer, "function");
  assert.equal(typeof baileys.BufferJSON?.reviver, "function");
  assert.equal(typeof baileys.proto?.Message?.AppStateSyncKeyData?.fromObject, "function");
});
