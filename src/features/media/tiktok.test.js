"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseTikTokUrl, validateMediaUrl, fetchTikTok, sendTikTok } = require("./tiktok");

test("accepts public TikTok URLs only", () => {
  assert.equal(parseTikTokUrl("https://www.tiktok.com/@demo/video/123"), "https://www.tiktok.com/@demo/video/123");
  assert.equal(parseTikTokUrl("https://vm.tiktok.com/abc/"), "https://vm.tiktok.com/abc/");
  assert.equal(parseTikTokUrl("http://www.tiktok.com/@demo/video/123"), null);
  assert.equal(parseTikTokUrl("https://example.com/@demo/video/123"), null);
});

test("accepts only HTTPS media URLs from TikWM or TikTok", () => {
  assert.equal(validateMediaUrl("https://www.tikwm.com/video/test.mp4"), "https://www.tikwm.com/video/test.mp4");
  assert.equal(validateMediaUrl("https://cdn.tiktok.com/video/test.mp4"), "https://cdn.tiktok.com/video/test.mp4");
  assert.equal(validateMediaUrl("http://www.tikwm.com/video.mp4"), null);
  assert.equal(validateMediaUrl("https://evil.example/video.mp4"), null);
});

test("fetchTikTok validates provider response and returns video metadata", async () => {
  const result = await fetchTikTok("https://www.tiktok.com/@demo/video/123", {
    fetchImpl:async () => ({
      ok:true,
      json:async () => ({ code:0, data:{ play:"https://www.tikwm.com/video/test.mp4", title:"Demo", author:{ nickname:"Creator" } } })
    })
  });
  assert.equal(result.title, "Demo");
  assert.equal(result.author, "Creator");
  assert.equal(result.mediaUrl, "https://www.tikwm.com/video/test.mp4");
});

test("sendTikTok sends a video for a valid public URL", async () => {
  const sent=[];
  const ctx={ args:["https://www.tiktok.com/@demo/video/123"], chatId:"chat", message:{id:"m"}, sock:{sendMessage:async (...args)=>sent.push(args)} };
  const result=await sendTikTok(ctx, { fetchImpl:async () => ({ ok:true, json:async () => ({ code:0, data:{ play:"https://www.tikwm.com/video/test.mp4", title:"Demo" } }) }) });
  assert.equal(result, null);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1].video.url, "https://www.tikwm.com/video/test.mp4");
});
