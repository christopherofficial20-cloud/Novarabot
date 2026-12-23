"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseEmojiPair, fetchEmojiSticker, MAX_STICKER_BYTES } = require("../src/features/media/emojimix");

test("emoji pair parser requires exactly two short values", () => {
  assert.deepEqual(parseEmojiPair(" 😎 + 🥰 "), ["😎","🥰"]);
  assert.equal(parseEmojiPair("😎"), null);
  assert.equal(parseEmojiPair("😎+🥰+😂"), null);
  assert.equal(parseEmojiPair("+🥰"), null);
  assert.equal(parseEmojiPair("x".repeat(17)+"+🥰"), null);
});

test("emojimix requires a Tenor key without exposing a secret", async () => {
  const result = await fetchEmojiSticker({input:"😎+🥰",apiKey:"",fetchImpl:async()=>{throw new Error("must not fetch")}});
  assert.match(result.error,/TENOR_API_KEY/);
  assert.doesNotMatch(result.error,/secret/i);
});

test("emojimix fetches an allowlisted transparent WebP sticker", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({url:String(url),options});
    if (calls.length === 1) return {
      ok:true,
      json:async()=>({results:[{media_formats:{tinywebp_transparent:{url:"https://media.tenor.com/abc/sticker.webp"}}}]})
    };
    return {
      ok:true,
      headers:{get:name=>name==="content-type"?"image/webp":name==="content-length"?"4":null},
      arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer
    };
  };
  const result = await fetchEmojiSticker({input:"😎+🥰",apiKey:"test-only",fetchImpl});
  assert.equal(result.buffer.length,4);
  assert.deepEqual(result.pair,["😎","🥰"]);
  const searchUrl = new URL(calls[0].url);
  assert.equal(searchUrl.hostname,"tenor.googleapis.com");
  assert.equal(searchUrl.searchParams.get("searchfilter"),"sticker");
  assert.equal(searchUrl.searchParams.get("media_filter"),"tinywebp_transparent");
  assert.equal(calls[1].url,"https://media.tenor.com/abc/sticker.webp");
  assert.ok(MAX_STICKER_BYTES <= 512*1024);
});

test("emojimix rejects untrusted media hosts and non-WebP responses", async () => {
  const badHost = async () => ({ok:true,json:async()=>({results:[{media_formats:{tinywebp_transparent:{url:"https://evil.example/sticker.webp"}}}]})});
  await assert.rejects(()=>fetchEmojiSticker({input:"😎+🥰",apiKey:"test",fetchImpl:badHost}),/pa otorize/i);
  let call=0;
  const wrongType=async()=>++call===1
    ? {ok:true,json:async()=>({results:[{media_formats:{tinywebp_transparent:{url:"https://media.tenor.com/a.webp"}}}]})}
    : {ok:true,headers:{get:()=> "image/png"},arrayBuffer:async()=>new Uint8Array([1]).buffer};
  await assert.rejects(()=>fetchEmojiSticker({input:"😎+🥰",apiKey:"test",fetchImpl:wrongType}),/pa WebP/i);
});
