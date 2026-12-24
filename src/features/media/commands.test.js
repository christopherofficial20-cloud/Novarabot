"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { sendGif, sendMeme } = require("./commands");

function mockContext() {
  const sent = [];
  return {
    sent,
    ctx: {
      chatId: "chat@s.whatsapp.net",
      message: { key: { id: "quoted-message" } },
      sock: { sendMessage: async (...args) => { sent.push(args); } }
    }
  };
}

test("GIF command validates query and reports missing provider configuration", async () => {
  const previousKey = process.env.GIPHY_API_KEY;
  delete process.env.GIPHY_API_KEY;
  try {
    assert.match(await sendGif(mockContext().ctx, ""), /Itilizasyon/);
    assert.match(await sendGif(mockContext().ctx, "cats"), /GIPHY_API_KEY/);
  } finally {
    if (previousKey === undefined) delete process.env.GIPHY_API_KEY;
    else process.env.GIPHY_API_KEY = previousKey;
  }
});

test("GIF command sends only HTTPS Giphy media returned by the provider", async () => {
  const previousKey = process.env.GIPHY_API_KEY;
  const previousFetch = global.fetch;
  process.env.GIPHY_API_KEY = "test-key";
  const { ctx, sent } = mockContext();
  global.fetch = async url => {
    assert.match(String(url), /^https:\/\/api\.giphy\.com\//);
    return {
      ok: true,
      json: async () => ({ data: [{ images: { downsized_medium: { mp4: "https://media.giphy.com/media/example/giphy.mp4" } } }] })
    };
  };
  try {
    assert.equal(await sendGif(ctx, "cats"), null);
    assert.equal(sent.length, 1);
    assert.equal(sent[0][1].gifPlayback, true);
    assert.equal(sent[0][1].video.url, "https://media.giphy.com/media/example/giphy.mp4");
  } finally {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GIPHY_API_KEY;
    else process.env.GIPHY_API_KEY = previousKey;
  }
});

test("GIF command rejects media URLs outside the Giphy HTTPS host", async () => {
  const previousKey = process.env.GIPHY_API_KEY;
  const previousFetch = global.fetch;
  process.env.GIPHY_API_KEY = "test-key";
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ data: [{ images: { downsized_medium: { mp4: "https://evil.example/file.mp4" } } }] })
  });
  try {
    await assert.rejects(sendGif(mockContext().ctx, "cats"), /lyen ki pa valab/);
  } finally {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GIPHY_API_KEY;
    else process.env.GIPHY_API_KEY = previousKey;
  }
});

test("meme command refuses NSFW and missing media results", async () => {
  const previousFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ nsfw: true, url: "https://i.redd.it/example.jpg" })
  });
  try {
    assert.match(await sendMeme(mockContext().ctx), /apwopriye/);
  } finally {
    global.fetch = previousFetch;
  }
});

test("meme command sends approved HTTPS image hosts only", async () => {
  const previousFetch = global.fetch;
  const { ctx, sent } = mockContext();
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ title: "Safe meme", url: "https://i.redd.it/example.jpg", nsfw: false, spoiler: false })
  });
  try {
    assert.equal(await sendMeme(ctx), null);
    assert.equal(sent.length, 1);
    assert.equal(sent[0][1].image.url, "https://i.redd.it/example.jpg");
    assert.match(sent[0][1].caption, /Safe meme/);
  } finally {
    global.fetch = previousFetch;
  }
});

test("meme command rejects unapproved media hosts", async () => {
  const previousFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ title: "Unexpected", url: "https://evil.example/image.jpg", nsfw: false, spoiler: false })
  });
  try {
    await assert.rejects(sendMeme(mockContext().ctx), /lyen ki pa otorize/);
  } finally {
    global.fetch = previousFetch;
  }
});
