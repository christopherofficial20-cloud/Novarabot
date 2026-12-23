"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "novara-goodbye-"));
process.env.NOVARA_DATA_DIR = temp;
const goodbye = require("../src/features/community/goodbye");

test("goodbye is disabled by default and keeps settings separate per group", () => {
  assert.deepEqual(goodbye.getGoodbyeConfig("group-a"), { enabled: false, message: "" });
  goodbye.updateGoodbyeConfig("group-a", { enabled: true, message: "Bye {user}" });
  assert.equal(goodbye.getGoodbyeConfig("group-a").enabled, true);
  assert.equal(goodbye.getGoodbyeConfig("group-b").enabled, false);
});

test("goodbye template replaces user and group placeholders", () => {
  assert.equal(goodbye.renderGoodbyeMessage("{user} left {group}", "@123", "NOVARA"), "@123 left NOVARA");
});

test("leave handler sends a mention only when enabled", async () => {
  const sent = [];
  const sock = {
    groupMetadata: async () => ({ subject: "NOVARA" }),
    sendMessage: async (...args) => sent.push(args)
  };
  await goodbye.handleGoodbyeLeave(sock, "group-off@g.us", ["111@s.whatsapp.net"]);
  assert.equal(sent.length, 0);
  goodbye.updateGoodbyeConfig("group-on@g.us", { enabled: true });
  await goodbye.handleGoodbyeLeave(sock, "group-on@g.us", ["222@s.whatsapp.net"]);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1].mentions, ["222@s.whatsapp.net"]);
  assert.match(sent[0][1].text, /NOVARA/);
});
