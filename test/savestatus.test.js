"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  captureStatus,
  findRecentStatus,
  isStatusMessage,
  statusContentType,
  unwrapMessage
} = require("../src/features/utility/savestatus");

test("only incoming WhatsApp status messages are cached", () => {
  const status = {
    key: { remoteJid: "status@broadcast", id: "status-test-1", fromMe: false },
    message: { conversation: "Hello" }
  };
  assert.equal(isStatusMessage(status), true);
  assert.equal(captureStatus(status, 1000), true);
  assert.equal(findRecentStatus("status-test-1", 2000), status);
  assert.equal(captureStatus({ ...status, key: { ...status.key, fromMe: true } }), false);
  assert.equal(captureStatus({ ...status, key: { ...status.key, remoteJid: "123@s.whatsapp.net" } }), false);
});

test("cached statuses expire after 24 hours", () => {
  const status = {
    key: { remoteJid: "status@broadcast", id: "status-test-expire", fromMe: false },
    message: { conversation: "Temporary" }
  };
  captureStatus(status, 1000);
  assert.equal(findRecentStatus("status-test-expire", 1000 + 24 * 60 * 60 * 1000 + 1), null);
});

test("unwraps ephemeral status wrappers and identifies supported content", () => {
  const wrapped = { ephemeralMessage: { message: { imageMessage: { caption: "photo" } } } };
  const unwrapped = unwrapMessage(wrapped);
  assert.equal(unwrapped.imageMessage.caption, "photo");
  assert.equal(statusContentType(wrapped), "image");
  assert.equal(statusContentType({ conversation: "plain text" }), "text");
  assert.equal(statusContentType({ stickerMessage: {} }), null);
});
