"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { takeSticker, setProfilePicture, makeStickerExif, registerStickerTools } = require("./sticker-tools");

function makeContext(kind = "stickerMessage", fileLength = 100) {
  const sent = [];
  const updated = [];
  const quotedMessage = { [kind]: { fileLength, mimetype: kind === "stickerMessage" ? "image/webp" : "image/jpeg" } };
  return {
    sent, updated,
    ctx: {
      chatId: "chat@s.whatsapp.net",
      args: ["NOVARA", "Pack"],
      message: { key: { id: "command" }, message: { extendedTextMessage: { contextInfo: {
        stanzaId: "quoted", participant: "user@s.whatsapp.net", quotedMessage
      } } } },
      quotedMessage,
      repliedMessageId: "quoted",
      repliedParticipant: "user@s.whatsapp.net",
      sock: {
        user: { id: "bot@s.whatsapp.net" },
        sendMessage: async (...args) => sent.push(args),
        updateProfilePicture: async (...args) => updated.push(args)
      }
    }
  };
}
function fakeSharp() {
  const api = {
    rotate() { return api; },
    withMetadata(options) { api.exif = options.exif; return api; },
    webp() { return api; },
    resize() { return api; },
    jpeg() { return api; },
    async toBuffer() { return Buffer.from("image-output"); }
  };
  return api;
}

test("sticker EXIF contains a bounded NOVARA pack name and JSON metadata", () => {
  const exif = makeStickerExif("NOVARA Pack");
  assert.ok(Buffer.isBuffer(exif));
  assert.equal(exif.readUInt32LE(14), exif.length - 22);
  assert.match(exif.subarray(22).toString(), /NOVARA Pack/);
});

test("take requires a quoted sticker and sends a processed sticker", async () => {
  const { ctx, sent } = makeContext();
  const result = await takeSticker(ctx, {
    download: async source => { assert.equal(source.key.id, "quoted"); return Buffer.from("webp"); },
    sharp: fakeSharp
  });
  assert.equal(result, null);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1].sticker, Buffer.from("image-output"));
});

test("take rejects oversized sticker before downloading", async () => {
  const { ctx } = makeContext("stickerMessage", 9 * 1024 * 1024);
  let downloaded = false;
  const result = await takeSticker(ctx, {
    download: async () => { downloaded = true; return Buffer.from("x"); },
    sharp: fakeSharp
  });
  assert.match(result, /8 MB/);
  assert.equal(downloaded, false);
});

test("setpp converts quoted image and updates only the bot profile", async () => {
  const { ctx, updated } = makeContext("imageMessage");
  const result = await setProfilePicture(ctx, {
    download: async () => Buffer.from("jpeg"),
    sharp: fakeSharp
  });
  assert.match(result, /mete ajou/);
  assert.equal(updated.length, 1);
  assert.equal(updated[0][0], "bot@s.whatsapp.net");
  assert.deepEqual(updated[0][1], Buffer.from("image-output"));
});

test("setpp does not update profile when no quoted image exists", async () => {
  const { ctx, updated } = makeContext("videoMessage");
  const result = await setProfilePicture(ctx, {
    download: async () => Buffer.from("video"),
    sharp: fakeSharp
  });
  assert.match(result, /Reponn dirèkteman/);
  assert.equal(updated.length, 0);
});

test("setpp is registered as WhatsApp owner-only", () => {
  const registered = [];
  registerStickerTools(command => registered.push(command));
  const setpp = registered.find(command => command.name === "setpp");
  const take = registered.find(command => command.name === "take");
  assert.equal(setpp.permission, "owner");
  assert.deepEqual(setpp.platforms, ["whatsapp"]);
  assert.deepEqual(take.platforms, ["whatsapp"]);
});
