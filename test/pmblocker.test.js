"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test("pmblocker defaults off and stores independent configuration per session", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-pmblocker-"));
  const previous = process.env.NOVARA_DATA_DIR;
  process.env.NOVARA_DATA_DIR = dir;
  const modulePath = require.resolve("../src/features/utility/pmblocker");
  delete require.cache[modulePath];
  const { DEFAULT_MESSAGE, getPmBlockerConfig, setPmBlockerConfig } = require(modulePath);
  assert.deepEqual(getPmBlockerConfig("session_one"), { enabled:false, message:DEFAULT_MESSAGE });
  setPmBlockerConfig("session_one", { enabled:true, message:"Kontakte owner la." });
  assert.deepEqual(getPmBlockerConfig("session_one"), { enabled:true, message:"Kontakte owner la." });
  assert.equal(getPmBlockerConfig("session_two").enabled, false);
  assert.throws(() => getPmBlockerConfig("../escape"), /pa valab/);
  assert.throws(() => setPmBlockerConfig("session_one", { message:"x".repeat(501) }), /500/);
  if (previous === undefined) delete process.env.NOVARA_DATA_DIR; else process.env.NOVARA_DATA_DIR = previous;
  delete require.cache[modulePath];
  fs.rmSync(dir, { recursive:true, force:true });
});

test("pmblocker command is owner-only and supports enable, disable and custom notice", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-pmblocker-command-"));
  const previous = process.env.NOVARA_DATA_DIR;
  process.env.NOVARA_DATA_DIR = dir;
  const modulePath = require.resolve("../src/features/utility/pmblocker");
  delete require.cache[modulePath];
  const { registerPmBlockerCommand } = require(modulePath);
  const { executeCommand } = require("../src/core/command-registry");
  registerPmBlockerCommand();
  const denied = await executeCommand("pmblocker", { platform:"whatsapp", args:["on"], sessionId:"owner-session", isOwner:false });
  assert.match(denied, /owner/);
  const enabled = await executeCommand("pmblocker", { platform:"whatsapp", args:["on"], sessionId:"owner-session", isOwner:true });
  assert.match(enabled, /aktive/);
  const changed = await executeCommand("pmblocker", { platform:"whatsapp", args:["setmsg","Nou","pa","aksepte"], sessionId:"owner-session", isOwner:true });
  assert.match(changed, /ajou/);
  const disabled = await executeCommand("pmblocker", { platform:"whatsapp", args:["off"], sessionId:"owner-session", isOwner:true });
  assert.match(disabled, /dezaktive/);
  if (previous === undefined) delete process.env.NOVARA_DATA_DIR; else process.env.NOVARA_DATA_DIR = previous;
  delete require.cache[modulePath];
  fs.rmSync(dir, { recursive:true, force:true });
});
