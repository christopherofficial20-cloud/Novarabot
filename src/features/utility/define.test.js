"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { defineWord } = require("./commands");

test("defineWord asks for a word when input is empty", async () => {
  assert.match(await defineWord(""), /Itilizasyon/);
});

test("defineWord rejects unsafe or overly long input", async () => {
  assert.match(await defineWord("https://example.com"), /Mete yon sèl mo/);
  assert.match(await defineWord("a".repeat(61)), /Mete yon sèl mo/);
});

test("defineWord formats dictionary definitions", async () => {
  const fetchImpl = async () => ({
    ok:true, status:200,
    json:async () => [{word:"bright",meanings:[{partOfSpeech:"adjective",definitions:[{definition:"Giving out or reflecting much light."}]}]}]
  });
  const result = await defineWord("bright", {fetchImpl});
  assert.match(result, /bright/);
  assert.match(result, /Giving out or reflecting much light/);
});

test("defineWord handles missing words", async () => {
  const fetchImpl = async () => ({ok:false,status:404});
  assert.match(await defineWord("notaword", {fetchImpl}), /Mwen pa jwenn definisyon/);
});
