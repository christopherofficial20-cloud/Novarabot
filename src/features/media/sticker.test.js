"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { sendSticker, imageSource } = require("./sticker");

test("uses an image attached to the command", () => {
  const message = { key: { remoteJid: "chat" }, message: { imageMessage: { fileLength: 10 } } };
  assert.equal(imageSource({ message }), message);
});

test("uses a quoted image when replying to it", () => {
  const source = imageSource({
    chatId: "chat",
    repliedMessageId: "quoted-id",
    repliedParticipant: "person@s.whatsapp.net",
    quotedMessage: { imageMessage: { fileLength: 10 } },
    message: { message: { extendedTextMessage: {} } }
  });
  assert.equal(source.key.id, "quoted-id");
  assert.equal(source.key.remoteJid, "chat");
  assert.ok(source.message.imageMessage);
});

test("rejects commands without an image", async () => {
  const result = await sendSticker({ message: { message: {} } });
  assert.match(result, /Voye yon imaj/);
});

test("rejects oversized image metadata before downloading", async () => {
  let downloaded = false;
  const result = await sendSticker({
    message: { message: { imageMessage: { fileLength: 9 * 1024 * 1024 } } },
    sock: {}
  }, { downloadMediaMessage: async () => { downloaded = true; } });
  assert.match(result, /8 MB/);
  assert.equal(downloaded, false);
});

test("converts an image and sends a sticker", async () => {
  const sent = [];
  const ctx = {
    chatId: "chat",
    message: { message: { imageMessage: { fileLength: 3 } } },
    sock: { sendMessage: async (...args) => sent.push(args) }
  };
  const fakeSharp = () => ({
    rotate() { return this; },
    resize() { return this; },
    webp() { return this; },
    async toBuffer() { return Buffer.from("webp-data"); }
  });
  const result = await sendSticker(ctx, {
    downloadMediaMessage: async () => Buffer.from("image-data"),
    sharp: fakeSharp
  });
  assert.equal(result, null);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1].sticker, Buffer.from("webp-data"));
});
