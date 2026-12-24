"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createTextSvg, escapeXml, renderText } = require("./text-image");

test("text image renderer escapes XML input", () => {
  assert.equal(escapeXml('<script a="b">x & y</script>'), "&lt;script a=&quot;b&quot;&gt;x &amp; y&lt;/script&gt;");
  const svg = createTextSvg("<NOVARA>");
  assert.match(svg.toString(), /&lt;NOVARA&gt;/);
  assert.doesNotMatch(svg.toString(), /<NOVARA>/);
});

test("text image renderer validates empty and oversized input", () => {
  assert.throws(() => createTextSvg(""), /Ekri tèks/);
  assert.throws(() => createTextSvg("x".repeat(81)), /80 karaktè/);
});

test("textmaker renders and sends a PNG image", async () => {
  const sent = [];
  const pipeline = {
    png(){ return this; },
    webp(){ return this; },
    async toBuffer(){ return Buffer.from("rendered"); }
  };
  const ctx = { args:["NOVARA","gold"], chatId:"chat", message:{key:{id:"m"}}, sock:{sendMessage:async (...args)=>sent.push(args)} };
  const result = await renderText(ctx, ctx.args, { sharp:() => pipeline });
  assert.equal(result, null);
  assert.equal(sent[0][1].image.toString(), "rendered");
});

test("attp renders and sends a WebP sticker", async () => {
  const sent = [];
  const pipeline = {
    png(){ return this; },
    webp(){ return this; },
    async toBuffer(){ return Buffer.from("webp-sticker"); }
  };
  const ctx = { args:["Hello"], chatId:"chat", message:{key:{id:"m"}}, sock:{sendMessage:async (...args)=>sent.push(args)} };
  const result = await renderText(ctx, ctx.args, { sticker:true, sharp:() => pipeline });
  assert.equal(result, null);
  assert.equal(sent[0][1].sticker.toString(), "webp-sticker");
});

test("text image commands require text", async () => {
  const result = await renderText({args:[]}, []);
  assert.match(result, /Itilizasyon/);
});
