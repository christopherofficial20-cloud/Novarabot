"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { rememberStatusMessage, findRecentStatus, saveStatusCommand } = require("../src/features/utility/savestatus");

test("remembers only incoming WhatsApp status messages", () => {
  const status = { key: { remoteJid: "status@broadcast", id: "status-1", fromMe: false }, message: { conversation: "Hello" } };
  assert.equal(rememberStatusMessage(status), true);
  assert.equal(findRecentStatus("status-1"), status);
  assert.equal(rememberStatusMessage({ ...status, key: { ...status.key, fromMe: true } }), false);
  assert.equal(rememberStatusMessage({ ...status, key: { ...status.key, remoteJid: "123@s.whatsapp.net" } }), false);
});

test("expires old cached statuses", () => {
  const status = { key: { remoteJid: "status@broadcast", id: "old-status", fromMe: false }, message: { conversation: "Old" } };
  rememberStatusMessage(status, 1000);
  assert.equal(findRecentStatus("old-status", 1000 + 24 * 60 * 60 * 1000 + 1), null);
});

test("manually saves a quoted text status to the owner's private chat", async () => {
  const sent = [];
  const sock = { sendMessage: async (...args) => { sent.push(args); } };
  const message = {
    key: { remoteJid: "owner@s.whatsapp.net", fromMe: true },
    message: { extendedTextMessage: { text: ".savestatus", contextInfo: {
      stanzaId: "quoted-status",
      participant: "friend@s.whatsapp.net",
      quotedMessage: { conversation: "A status to keep" }
    } } }
  };
  const result = await saveStatusCommand({ sock, chatId: "owner@s.whatsapp.net", message });
  assert.equal(result, undefined);
  assert.equal(sent.length, 2);
  assert.equal(sent[0][1].text, "💾 Status sove\n\nA status to keep");
  assert.match(sent[1][1].text, /sove status la/);
});
