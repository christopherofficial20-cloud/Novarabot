"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test("autoread is disabled by default and reads only incoming messages when enabled", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-autoread-"));
  const previous = process.env.NOVARA_DATA_DIR;
  process.env.NOVARA_DATA_DIR = dir;
  const modulePath = require.resolve("../src/features/utility/autoread");
  delete require.cache[modulePath];
  const { getAutoreadConfig, setAutoreadEnabled, handleAutoread } = require(modulePath);
  const calls = [];
  const sock = { readMessages: async keys => calls.push(keys) };
  const message = { key: { remoteJid:"123@g.us", id:"abc", participant:"456@s.whatsapp.net" } };
  assert.deepEqual(getAutoreadConfig(), { enabled:false });
  assert.equal(await handleAutoread(sock, message), false);
  setAutoreadEnabled(true);
  assert.equal(await handleAutoread(sock, message), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0].id, "abc");
  assert.equal(await handleAutoread(sock, { key:{ ...message.key, fromMe:true } }), false);
  assert.equal(calls.length, 1);
  if (previous === undefined) delete process.env.NOVARA_DATA_DIR; else process.env.NOVARA_DATA_DIR = previous;
  delete require.cache[modulePath];
  fs.rmSync(dir, { recursive:true, force:true });
});
