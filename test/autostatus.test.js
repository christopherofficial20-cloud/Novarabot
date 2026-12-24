"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "novara-autostatus-"));
process.env.NOVARA_DATA_DIR = temp;
const { getAutoStatusConfig, setAutoStatusConfig, handleAutoStatus, registerAutoStatusCommand } = require("../src/features/utility/autostatus");
const { executeCommand } = require("../src/core/command-registry");
registerAutoStatusCommand();

test("autostatus is off by default and isolated by WhatsApp session", () => {
  assert.deepEqual(getAutoStatusConfig("session_one"), { enabled: false });
  setAutoStatusConfig("session_one", true);
  assert.deepEqual(getAutoStatusConfig("session_one"), { enabled: true });
  assert.deepEqual(getAutoStatusConfig("session_two"), { enabled: false });
});

test("autostatus config rejects unsafe session identifiers", () => {
  assert.throws(() => getAutoStatusConfig("../other"), /pa valab/);
  assert.throws(() => setAutoStatusConfig("../other", true), /pa valab/);
});

test("autostatus only reads incoming status updates when enabled", async () => {
  const calls = [];
  const sock = { readMessages: async keys => calls.push(keys) };
  const status = { key: { id: "status-1", remoteJid: "status@broadcast", fromMe: false } };
  assert.equal(await handleAutoStatus(sock, status, "disabled"), false);
  assert.equal(await handleAutoStatus(sock, status, "session_one"), true);
  assert.equal(calls.length, 1);
  assert.equal(await handleAutoStatus(sock, { key: { ...status.key, fromMe: true } }, "session_one"), false);
  assert.equal(await handleAutoStatus(sock, { key: { ...status.key, remoteJid: "123@s.whatsapp.net" } }, "session_one"), false);
});

test("autostatus command is owner-only and controls only its session", async () => {
  const denied = await executeCommand("autostatus", { platform: "whatsapp", args: ["on"], sessionId: "session_three", isOwner: false });
  assert.match(denied, /owner/);
  const enabled = await executeCommand("autostatus", { platform: "whatsapp", args: ["on"], sessionId: "session_three", isOwner: true });
  assert.match(enabled, /aktive/);
  const state = await executeCommand("autostatus", { platform: "whatsapp", args: ["status"], sessionId: "session_three", isOwner: true });
  assert.match(state, /ON/);
});
