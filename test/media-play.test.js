"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateQuery, validatePreviewUrl, searchTrack, sendPlay } = require("../src/features/media/play");

test("play validates and normalizes search input", () => {
  assert.equal(validateQuery("  Burna   Boy  "), "Burna Boy");
  assert.equal(validateQuery(""), null);
  assert.equal(validateQuery("x".repeat(101)), null);
  assert.equal(validateQuery("a\\nb"), "a b");
});

test("play only accepts HTTPS Deezer preview CDN URLs", () => {
  assert.equal(validatePreviewUrl("https://cdnt-preview.dzcdn.net/a.mp3"), "https://cdnt-preview.dzcdn.net/a.mp3");
  assert.throws(() => validatePreviewUrl("https://evil.example/a.mp3"), /otorize/i);
  assert.throws(() => validatePreviewUrl("http://cdnt-preview.dzcdn.net/a.mp3"), /otorize/i);
});

test("play searches tracks and returns only official preview metadata", async () => {
  let requested;
  const fetchImpl = async (url, options) => {
    requested = {url:String(url), options};
    return {
      ok:true,
      headers:{get:()=> "512"},
      json:async()=>({data:[{
        title:"Test Song", link:"https://www.deezer.com/track/123",
        preview:"https://cdnt-preview.dzcdn.net/a.mp3",
        duration:210, artist:{name:"Test Artist"}, album:{title:"Test Album"}
      }]})
    };
  };
  const result = await searchTrack("Test Song", {fetchImpl});
  assert.equal(result.tracks[0].title, "Test Song");
  assert.equal(result.tracks[0].artist, "Test Artist");
  assert.equal(new URL(requested.url).hostname, "api.deezer.com");
  assert.equal(new URL(requested.url).searchParams.get("q"), "Test Song");
  assert.equal(requested.options.redirect, "error");
});

test("play refuses invalid input without making a network request", async () => {
  let called = false;
  const result = await searchTrack("x".repeat(101), {fetchImpl:async()=>{called=true;}});
  assert.match(result.error, /100 karaktè/);
  assert.equal(called, false);
});

test("play sends a preview as audio and never exposes a full-track download", async () => {
  let sent;
  const ctx = {
    args:["Test Song"],
    chatId:"chat",
    message:{key:{id:"quoted"}},
    sock:{sendMessage:async(...args)=>{sent=args;}}
  };
  const fetchImpl = async()=>({
    ok:true, headers:{get:()=> "512"},
    json:async()=>({data:[{
      title:"Test Song", link:"https://www.deezer.com/track/123",
      preview:"https://cdnt-preview.dzcdn.net/a.mp3",
      duration:210, artist:{name:"Test Artist"}
    }]})
  });
  await sendPlay(ctx, {fetchImpl});
  assert.equal(sent[0], "chat");
  assert.equal(sent[1].mimetype, "audio/mpeg");
  assert.equal(sent[1].audio.url, "https://cdnt-preview.dzcdn.net/a.mp3");
  assert.match(sent[1].caption, /preview ofisyèl 30 segonn/i);
  assert.ok(sent[1].caption.includes("https://www.deezer.com/track/123"));
});
