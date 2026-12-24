"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { blurImage } = require("./blur");

function sharpMock(output) {
  const pipeline = {
    rotate(){ return this; },
    resize(){ return this; },
    blur(){ return this; },
    jpeg(){ return this; },
    async toBuffer(){ return output; }
  };
  return () => pipeline;
}

test("img-blur asks for an image when none is supplied or quoted", async () => {
  const result = await blurImage({ message:{ message:{} } });
  assert.match(result, /Voye yon imaj/);
});

test("img-blur rejects declared oversized input before download", async () => {
  let downloaded = false;
  const result = await blurImage({
    message:{ message:{ imageMessage:{ fileLength:9 * 1024 * 1024 } } }
  }, { downloadMediaMessage:async () => { downloaded = true; } });
  assert.match(result, /8 MB/);
  assert.equal(downloaded, false);
});

test("img-blur downloads, processes, and sends a bounded image", async () => {
  const sent = [];
  const output = Buffer.from("blurred-image");
  const ctx = {
    message:{ key:{ id:"m1" }, message:{ imageMessage:{ fileLength:5 } } },
    chatId:"chat-1",
    sock:{ sendMessage:async (...args) => sent.push(args) }
  };
  const result = await blurImage(ctx, {
    downloadMediaMessage:async () => Buffer.from("source-image"),
    sharp:sharpMock(output)
  });
  assert.equal(result, null);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], "chat-1");
  assert.equal(sent[0][1].image, output);
  assert.match(sent[0][1].caption, /flou/);
});

test("img-blur refuses an empty downloaded image", async () => {
  const ctx = {
    message:{ message:{ imageMessage:{} } },
    chatId:"chat-1",
    sock:{ sendMessage:async () => assert.fail("must not send") }
  };
  const result = await blurImage(ctx, {
    downloadMediaMessage:async () => Buffer.alloc(0),
    sharp:sharpMock(Buffer.from("unused"))
  });
  assert.match(result, /pa kapab li imaj/);
});
