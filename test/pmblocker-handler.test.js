"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test("pmblocker stops non-owner direct messages per session and leaves owner and groups untouched", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-pmblocker-handler-"));
  const previous = {
    data:process.env.NOVARA_DATA_DIR,
    owner:process.env.OWNER_NUMBER
  };
  process.env.NOVARA_DATA_DIR = dir;
  process.env.OWNER_NUMBER = "50900000000";
  const pmPath = require.resolve("../src/features/utility/pmblocker");
  const handlerPath = require.resolve("../src/platforms/whatsapp/command-handler");
  delete require.cache[pmPath];
  delete require.cache[handlerPath];
  const { setPmBlockerConfig } = require(pmPath);
  const { handleWhatsAppMessage, shouldBlockPrivateMessage } = require(handlerPath);
  setPmBlockerConfig("session_one", { enabled:true, message:"DM fèmen." });
  assert.equal(shouldBlockPrivateMessage("session_one", "50911111111@s.whatsapp.net", false, false), true);
  assert.equal(shouldBlockPrivateMessage("session_one", "50900000000@s.whatsapp.net", false, false), false);
  assert.equal(shouldBlockPrivateMessage("session_one", "50911111111@s.whatsapp.net", false, true), false);
  assert.equal(shouldBlockPrivateMessage("session_one", "50911111111@s.whatsapp.net", true, false), false);
  assert.equal(shouldBlockPrivateMessage("session_two", "50911111111@s.whatsapp.net", false, false), false);
  const sent = [];
  const sock = { sendMessage: async (...args) => sent.push(args) };
  await handleWhatsAppMessage(sock, {
    key:{ remoteJid:"50911111111@s.whatsapp.net", fromMe:false, id:"in-1" },
    message:{ conversation:"Bonjou" }
  }, { sessionId:"session_one" });
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1].text, "DM fèmen.");
  if (previous.data === undefined) delete process.env.NOVARA_DATA_DIR; else process.env.NOVARA_DATA_DIR = previous.data;
  if (previous.owner === undefined) delete process.env.OWNER_NUMBER; else process.env.OWNER_NUMBER = previous.owner;
  delete require.cache[pmPath];
  delete require.cache[handlerPath];
  fs.rmSync(dir, { recursive:true, force:true });
});
