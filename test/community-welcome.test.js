"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "novara-welcome-"));
process.env.NOVARA_DATA_DIR = temp;
const welcome = require("../src/features/community/welcome");

test("welcome is disabled by default and stores group settings separately", () => {
  assert.deepEqual(welcome.getWelcomeConfig("group-a"), { enabled: false, message: "" });
  welcome.updateWelcomeConfig("group-a", { enabled: true, message: "Hello {user}" });
  assert.equal(welcome.getWelcomeConfig("group-a").enabled, true);
  assert.equal(welcome.getWelcomeConfig("group-b").enabled, false);
});

test("welcome template replaces supported placeholders", () => {
  assert.equal(
    welcome.renderWelcomeMessage("Hi {user}, welcome to {group}: {description}", "@123", "NOVARA", "A group"),
    "Hi @123, welcome to NOVARA: A group"
  );
});

test("join handler sends a mention only when enabled", async () => {
  const sent = [];
  const sock = {
    groupMetadata: async () => ({ subject: "NOVARA", desc: "Community" }),
    sendMessage: async (...args) => sent.push(args)
  };
  await welcome.handleWelcomeJoin(sock, "group-off@g.us", ["111@s.whatsapp.net"]);
  assert.equal(sent.length, 0);
  welcome.updateWelcomeConfig("group-on@g.us", { enabled: true });
  await welcome.handleWelcomeJoin(sock, "group-on@g.us", ["222@s.whatsapp.net"]);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1].mentions, ["222@s.whatsapp.net"]);
  assert.match(sent[0][1].text, /NOVARA/);
});
