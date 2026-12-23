"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-topmembers-"));
const previous = process.env.NOVARA_DATA_DIR;
process.env.NOVARA_DATA_DIR = dir;
const modulePath = require.resolve("../src/features/community/topmembers");
delete require.cache[modulePath];
const { incrementMessageCount, getTopMembers } = require(modulePath);

test("counts only incoming participant messages in WhatsApp groups", () => {
  assert.equal(incrementMessageCount({ key:{ remoteJid:"group@g.us", participant:"111@s.whatsapp.net" } }), true);
  assert.equal(incrementMessageCount({ key:{ remoteJid:"group@g.us", participant:"222@s.whatsapp.net" } }), true);
  assert.equal(incrementMessageCount({ key:{ remoteJid:"group@g.us", participant:"111@s.whatsapp.net" } }), true);
  assert.equal(incrementMessageCount({ key:{ remoteJid:"group@g.us", participant:"333@s.whatsapp.net", fromMe:true } }), false);
  assert.equal(incrementMessageCount({ key:{ remoteJid:"123@s.whatsapp.net" } }), false);
  assert.deepEqual(getTopMembers("group@g.us"), [
    { id:"111@s.whatsapp.net", count:2 },
    { id:"222@s.whatsapp.net", count:1 }
  ]);
});

test("keeps counts separate between groups and caps requested results", () => {
  incrementMessageCount({ key:{ remoteJid:"other@g.us", participant:"444@s.whatsapp.net" } });
  assert.equal(getTopMembers("other@g.us").length, 1);
  assert.equal(getTopMembers("group@g.us", 100).length, 2);
});

test.after(() => {
  if (previous === undefined) delete process.env.NOVARA_DATA_DIR; else process.env.NOVARA_DATA_DIR = previous;
  delete require.cache[modulePath];
  fs.rmSync(dir, { recursive:true, force:true });
});
