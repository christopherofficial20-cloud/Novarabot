"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-antibot-"));
process.env.NOVARA_DATA_DIR = dir;
const { getAntibotConfig, setAntibotEnabled, isBaileysBotId, handleInboundAntibot } = require("./antibot");

test("antibot is disabled by default and stores settings per group", () => {
  assert.deepEqual(getAntibotConfig("group-a@g.us"), { enabled:false });
  setAntibotEnabled("group-a@g.us", true);
  assert.equal(getAntibotConfig("group-a@g.us").enabled, true);
  assert.equal(getAntibotConfig("group-b@g.us").enabled, false);
});

test("recognizes supported message ID fingerprints only", () => {
  assert.equal(isBaileysBotId("BAE5123456789012"), true);
  assert.equal(isBaileysBotId("3EB012345678"), true);
  assert.equal(isBaileysBotId("ordinary-message-id"), false);
  assert.equal(isBaileysBotId(""), false);
});

test("warns only when enabled and bot is admin; never deletes or kicks", async () => {
  setAntibotEnabled("group-c@g.us", true);
  const sent = [];
  const sock = {
    user:{ id:"99999@s.whatsapp.net" },
    groupMetadata:async () => ({ participants:[
      { id:"99999@s.whatsapp.net", admin:"admin" },
      { id:"11111@s.whatsapp.net" }
    ] }),
    sendMessage:async (...args) => sent.push(args)
  };
  const message = { key:{ remoteJid:"group-c@g.us", id:"BAE5123456789012", participant:"11111@s.whatsapp.net" } };
  assert.equal(await handleInboundAntibot(sock, message), true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1].delete, undefined);
  assert.equal(typeof sock.groupParticipantsUpdate, "undefined");
  assert.equal(await handleInboundAntibot(sock, message), false);
});

test("does not warn for admin senders or disabled groups", async () => {
  const sock = {
    user:{ id:"99999@s.whatsapp.net" },
    groupMetadata:async () => ({ participants:[
      { id:"99999@s.whatsapp.net", admin:"admin" },
      { id:"11111@s.whatsapp.net", admin:"admin" }
    ] }),
    sendMessage:async () => { throw new Error("should not send"); }
  };
  const message = { key:{ remoteJid:"group-b@g.us", id:"BAE5123456789012", participant:"11111@s.whatsapp.net" } };
  assert.equal(await handleInboundAntibot(sock, message), false);
});
