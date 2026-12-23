"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { fact } = require("../src/features/utility/commands");

test("fact command returns validated fact text", async t => {
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    assert.match(String(url), /^https:\/\/uselessfacts\.jsph\.pl\/api\/v2\/facts\/random\?language=en$/);
    assert.equal(options.headers.Accept, "application/json");
    return { ok: true, json: async () => ({ text: "Octopuses have three hearts." }) };
  };
  t.after(() => { global.fetch = originalFetch; });
  assert.equal(await fact(), "💡 Ti enfòmasyon:\nOctopuses have three hearts.");
});

test("fact command rejects an unsuccessful provider response", async t => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: false });
  t.after(() => { global.fetch = originalFetch; });
  await assert.rejects(fact(), /Sèvis enfòmasyon an pa disponib/);
});

test("fact command rejects an empty provider payload", async t => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => ({ text: "  " }) });
  t.after(() => { global.fetch = originalFetch; });
  await assert.rejects(fact(), /pa retounen okenn enfòmasyon/);
});
