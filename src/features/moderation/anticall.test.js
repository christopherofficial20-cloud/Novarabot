"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-anticall-"));
process.env.NOVARA_DATA_DIR = dataDir;
const anticall = require("./anticall");

test("anticall is disabled by default for every session", () => {
  assert.deepEqual(anticall.readConfig(), { enabled: false });
  assert.deepEqual(anticall.readConfig("session-two"), { enabled: false });
});

test("each WhatsApp session has an independent anticall setting", () => {
  anticall.writeConfig(true, "session-one");
  assert.deepEqual(anticall.readConfig("session-one"), { enabled: true });
  assert.deepEqual(anticall.readConfig("session-two"), { enabled: false });
  anticall.writeConfig(true, "session-two");
  anticall.writeConfig(false, "session-one");
  assert.deepEqual(anticall.readConfig("session-one"), { enabled: false });
  assert.deepEqual(anticall.readConfig("session-two"), { enabled: true });
});

test("incoming calls are untouched while this session's anticall is off", async () => {
  let rejected = 0;
  const sock = { rejectCall: async () => { rejected += 1; } };
  await anticall.handleIncomingCalls(sock, [{ id: "call-1", from: "50912345678@s.whatsapp.net", status: "offer" }], "off-session");
  assert.equal(rejected, 0);
});

test("when enabled, only incoming offer calls for the selected session are rejected", async () => {
  anticall.writeConfig(true, "enabled-session");
  const rejected = [];
  const notices = [];
  const sock = {
    rejectCall: async (id, from) => rejected.push([id, from]),
    sendMessage: async (to, message) => notices.push([to, message.text])
  };
  await anticall.handleIncomingCalls(sock, [
    { id: "incoming-1", from: "50912345678@s.whatsapp.net", status: "offer" },
    { id: "accepted-1", from: "50912345678@s.whatsapp.net", status: "accept" },
    { id: "missing-from", status: "offer" }
  ], "enabled-session");
  assert.deepEqual(rejected, [["incoming-1", "50912345678@s.whatsapp.net"]]);
  assert.equal(notices.length, 1);
  assert.match(notices[0][1], /apèl WhatsApp yo pa disponib/i);
});

test("legacy single-account setting migrates only to the default session", () => {
  fs.writeFileSync(path.join(dataDir, "anticall.json"), JSON.stringify({ enabled: true }));
  assert.deepEqual(anticall.readConfig("default"), { enabled: true });
  assert.deepEqual(anticall.readConfig("multi-account"), { enabled: false });
});

test("invalid session IDs are rejected", () => {
  assert.throws(() => anticall.readConfig("../other"), /Invalid WhatsApp session ID/);
});
