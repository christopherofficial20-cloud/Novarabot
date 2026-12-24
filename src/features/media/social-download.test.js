"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseSocialUrl, getCobaltEndpoint, validateMediaUrl, mediaKind, requestCobalt } = require("./social-download");

test("accepts only HTTPS links for the selected social platform", () => {
  assert.ok(parseSocialUrl("https://www.instagram.com/reel/abc/", "instagram"));
  assert.equal(parseSocialUrl("https://facebook.com/watch/1", "instagram"), null);
  assert.equal(parseSocialUrl("http://instagram.com/reel/abc", "instagram"), null);
  assert.ok(parseSocialUrl("https://fb.watch/abc", "facebook"));
});

test("requires a clean HTTPS Cobalt API base URL", () => {
  assert.equal(getCobaltEndpoint("http://cobalt.example"), null);
  assert.equal(getCobaltEndpoint("https://cobalt.example"), "https://cobalt.example/");
  assert.equal(getCobaltEndpoint("https://user:pass@cobalt.example"), null);
});

test("allows HTTP only for Railway private Cobalt endpoints", () => {
  assert.equal(getCobaltEndpoint("http://novara-cobalt.railway.internal:9000"), "http://novara-cobalt.railway.internal:9000/");
  assert.equal(getCobaltEndpoint("http://cobalt.example"), null);
});

test("validates media URLs and identifies picker media types", () => {
  assert.equal(validateMediaUrl("javascript:alert(1)"), null);
  assert.equal(mediaKind({type:"photo"}), "image");
  assert.equal(mediaKind({type:"video"}), "video");
  assert.equal(mediaKind({filename:"picture.jpg"}), "image");
});

test("fails closed when Cobalt is not configured", async () => {
  await assert.rejects(
    requestCobalt("https://www.instagram.com/reel/abc/", { env:{} }),
    /COBALT_API_URL/
  );
});

test("parses Cobalt picker responses and ignores unsafe links", async () => {
  const result = await requestCobalt("https://www.instagram.com/p/abc/", {
    env:{ COBALT_API_URL:"https://cobalt.example" },
    fetchImpl:async () => ({ ok:true, json:async () => ({
      status:"picker", picker:[
        {type:"photo",url:"https://cdn.example/p.jpg"},
        {type:"video",url:"http://bad.example/v.mp4"}
      ]
    }) })
  });
  assert.deepEqual(result, [{url:"https://cdn.example/p.jpg",type:"photo"}]);
});

test("Instagram sticker media URLs must use trusted Instagram CDN hosts", () => {
  const { validateInstagramMediaUrl } = require("./social-download");
  assert.ok(validateInstagramMediaUrl("https://scontent.cdninstagram.com/photo.jpg"));
  assert.ok(validateInstagramMediaUrl("https://cdn.example.fbcdn.net/photo.jpg"));
  assert.equal(validateInstagramMediaUrl("https://cdn.example/photo.jpg"), null);
  assert.equal(validateInstagramMediaUrl("http://scontent.cdninstagram.com/photo.jpg"), null);
});

test("registers igs and rejects missing provider configuration safely", async () => {
  const { registerSocialDownloadCommands } = require("./social-download");
  const registered = [];
  registerSocialDownloadCommands(command => registered.push(command));
  const igs = registered.find(command => command.name === "igs");
  assert.ok(igs);
  await assert.rejects(igs.execute({ args:["https://www.instagram.com/p/example/"], sock:{}, chatId:"chat", message:{} }), /COBALT_API_URL/);
});
