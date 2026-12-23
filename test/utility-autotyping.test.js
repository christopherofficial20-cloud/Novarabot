"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test("autotyping is disabled by default and sends a composing presence only when enabled", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-autotyping-"));
  const previous = process.env.NOVARA_DATA_DIR;
  process.env.NOVARA_DATA_DIR = dir;
  const modulePath = require.resolve("../src/features/utility/autotyping");
  delete require.cache[modulePath];
  const { getAutotypingConfig, setAutotypingEnabled, handleAutotyping, stopAutotypingTimers } = require(modulePath);
  const calls = [];
  const sock = {
    presenceSubscribe: async chat => calls.push(["subscribe", chat]),
    sendPresenceUpdate: async (status, chat) => calls.push([status, chat])
  };
  const message = { key:{ remoteJid:"123@g.us", id:"m1" }, message:{ conversation:"hello" } };
  assert.deepEqual(getAutotypingConfig(), { enabled:false });
  assert.equal(await handleAutotyping(sock, message), false);
  assert.equal(calls.length, 0);
  setAutotypingEnabled(true);
  assert.equal(await handleAutotyping(sock, message), true);
  assert.deepEqual(calls, [["subscribe","123@g.us"],["composing","123@g.us"]]);
  assert.equal(await handleAutotyping(sock, { ...message, key:{ ...message.key, fromMe:true } }), false);
  stopAutotypingTimers();
  if (previous === undefined) delete process.env.NOVARA_DATA_DIR; else process.env.NOVARA_DATA_DIR = previous;
  delete require.cache[modulePath];
  fs.rmSync(dir, { recursive:true, force:true });
});
