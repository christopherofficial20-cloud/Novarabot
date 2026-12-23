"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-antidelete-"));
process.env.NOVARA_DATA_DIR = dataDir;
const feature = require("./antidelete");

test("antidelete is disabled by default for each session", () => {
  assert.deepEqual(feature.readConfig("one"), { enabled: false });
  assert.deepEqual(feature.readConfig("two"), { enabled: false });
});

test("antidelete settings are isolated by WhatsApp session", () => {
  feature.writeConfig(true, "one");
  assert.deepEqual(feature.readConfig("one"), { enabled: true });
  assert.deepEqual(feature.readConfig("two"), { enabled: false });
});

test("only revoke protocol messages are detected", () => {
  assert.equal(feature.isRevokeMessage({ message: { conversation: "hello" } }), false);
  assert.equal(feature.isRevokeMessage({ message: { protocolMessage: { type: 0 } } }), true);
  assert.equal(feature.isRevokeMessage({ message: { protocolMessage: { type: "REVOKE" } } }), true);
});

test("no alert is sent while disabled", async () => {
  let sent = 0;
  const sock = { user: { id: "50912345678@s.whatsapp.net" }, sendMessage: async () => { sent++; } };
  const message = { key: { remoteJid: "123@g.us" }, message: { protocolMessage: { type: 0, key: { remoteJid: "123@g.us", id: "m1" } } } };
  assert.equal(await feature.handleDeletedMessage(sock, message, "two"), false);
  assert.equal(sent, 0);
});

test("enabled session sends metadata-only alert to owner without message content", async () => {
  feature.writeConfig(true, "one");
  let destination, payload;
  const sock = { user: { id: "50912345678@s.whatsapp.net" }, sendMessage: async (to, body) => { destination = to; payload = body; } };
  const message = { key: { remoteJid: "123@g.us" }, message: { protocolMessage: { type: 0, key: { remoteJid: "123@g.us", participant: "50987654321@s.whatsapp.net", id: "msg-1" } } } };
  assert.equal(await feature.handleDeletedMessage(sock, message, "one"), true);
  assert.equal(destination, "50912345678@s.whatsapp.net");
  assert.match(payload.text, /mesaj efase te detekte/i);
  assert.match(payload.text, /\+50987654321/);
  assert.doesNotMatch(payload.text, /deleted message body/i);
  assert.match(payload.text, /pa konsève ni repibliye/i);
});

test("invalid session IDs are rejected", () => {
  assert.throws(() => feature.readConfig("../other"), /Invalid WhatsApp session ID/);
});
