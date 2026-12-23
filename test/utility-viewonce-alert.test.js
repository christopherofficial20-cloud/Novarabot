"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isViewOnceMessage, handleViewOnceAlert } = require("../src/features/utility/viewonce-alert");

test("detects View Once v1 and v2 wrappers", () => {
  assert.equal(isViewOnceMessage({ message: { viewOnceMessage: { message: { imageMessage: {} } } } }), true);
  assert.equal(isViewOnceMessage({ message: { viewOnceMessageV2: { message: { videoMessage: {} } } } }), true);
  assert.equal(isViewOnceMessage({ message: { imageMessage: { viewOnce: true } } }), true);
  assert.equal(isViewOnceMessage({ message: { conversation: "ordinary text" } }), false);
});

test("sends owner an alert without forwarding or downloading View Once content", async () => {
  const previousOwner = process.env.OWNER_NUMBER;
  process.env.OWNER_NUMBER = "18005550123";
  const sent = [];
  const sock = { sendMessage: async (...args) => { sent.push(args); } };
  const message = {
    key: { remoteJid: "18005550999@s.whatsapp.net", fromMe: false },
    message: { viewOnceMessageV2: { message: { imageMessage: { caption: "private caption" } } } }
  };
  try {
    assert.equal(await handleViewOnceAlert(sock, message), true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0][0], "18005550123@s.whatsapp.net");
    assert.match(sent[0][1].text, /View Once/);
    assert.match(sent[0][1].text, /\+18005550999/);
    assert.doesNotMatch(sent[0][1].text, /private caption/);
    assert.equal(Object.keys(sent[0][1]).some(key => ["image", "video", "audio", "document"].includes(key)), false);
  } finally {
    if (previousOwner === undefined) delete process.env.OWNER_NUMBER;
    else process.env.OWNER_NUMBER = previousOwner;
  }
});

test("normalizes the connected Baileys account JID without its device suffix", async () => {
  const previousOwner = process.env.OWNER_NUMBER;
  delete process.env.OWNER_NUMBER;
  const sent = [];
  const sock = {
    user: { id: "18005550123:7@s.whatsapp.net" },
    sendMessage: async (...args) => { sent.push(args); }
  };
  try {
    const message = {
      key: { remoteJid: "18005550999@s.whatsapp.net", fromMe: false },
      message: { viewOnceMessageV2: { message: { imageMessage: {} } } }
    };
    assert.equal(await handleViewOnceAlert(sock, message), true);
    assert.equal(sent[0][0], "18005550123@s.whatsapp.net");
  } finally {
    if (previousOwner === undefined) delete process.env.OWNER_NUMBER;
    else process.env.OWNER_NUMBER = previousOwner;
  }
});

test("ignores normal messages, outgoing messages, and statuses", async () => {
  const sock = { sendMessage: async () => { throw new Error("should not send"); } };
  assert.equal(await handleViewOnceAlert(sock, { key: { remoteJid: "123@s.whatsapp.net" }, message: { conversation: "hello" } }), false);
  assert.equal(await handleViewOnceAlert(sock, { key: { remoteJid: "123@s.whatsapp.net", fromMe: true }, message: { viewOnceMessage: { message: { imageMessage: {} } } } }), false);
  assert.equal(await handleViewOnceAlert(sock, { key: { remoteJid: "status@broadcast" }, message: { viewOnceMessage: { message: { imageMessage: {} } } } }), false);
});
