"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isSelfChatMessage, jidPhone } = require("../src/platforms/whatsapp/command-handler");

test("recognizes self-chat when phone JIDs differ only by device suffix", () => {
  const sock = { user: { id: "50912345678:4@s.whatsapp.net" } };
  const message = { key: { fromMe: true, remoteJid: "50912345678@s.whatsapp.net" } };
  assert.equal(isSelfChatMessage(sock, message), true);
});

test("recognizes self-chat through Baileys LID alternate JID", () => {
  const sock = { user: { id: "50912345678@s.whatsapp.net", lid: "123456789012345@lid" } };
  const message = { key: {
    fromMe: true,
    remoteJid: "123456789012345@lid",
    remoteJidAlt: "50912345678@s.whatsapp.net"
  } };
  assert.equal(isSelfChatMessage(sock, message), true);
});

test("does not mistake unrelated LID digits for a phone number", () => {
  const sock = { user: { id: "50912345678@s.whatsapp.net" } };
  const message = { key: { fromMe: true, remoteJid: "50912345678@lid" } };
  assert.equal(isSelfChatMessage(sock, message), false);
  assert.equal(jidPhone("50912345678@lid"), "");
});

test("keeps incoming messages eligible for normal sender handling", () => {
  const message = { key: { fromMe: false, remoteJid: "50999999999@s.whatsapp.net" } };
  assert.equal(isSelfChatMessage({}, message), true);
});
