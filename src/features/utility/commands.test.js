"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { defineWord, inspectUrl } = require("./commands");

test("define requires a term and rejects unsafe or oversized input", async () => {
  assert.match(await defineWord(""), /Itilizasyon/);
  assert.match(await defineWord("hello<script>"), /lèt sèlman/);
  assert.match(await defineWord("a".repeat(61)), /lèt sèlman/);
});

test("define returns bounded dictionary meanings from a successful response", async () => {
  const fetchImpl = async (url, options) => {
    assert.match(url, /api\.dictionaryapi\.dev/);
    assert.equal(options.headers.Accept, "application/json");
    return {
      status: 200,
      ok: true,
      json: async () => [{
        word: "bright",
        meanings: [{
          partOfSpeech: "adjective",
          definitions: [
            { definition: "Giving out or reflecting much light." },
            { definition: "Intelligent and quick-witted." },
            { definition: "A third definition that should be omitted." }
          ]
        }]
      }]
    };
  };
  const result = await defineWord("bright", { fetchImpl });
  assert.match(result, /bright/);
  assert.match(result, /adjective/);
  assert.match(result, /Giving out or reflecting much light/);
  assert.match(result, /Intelligent and quick-witted/);
  assert.doesNotMatch(result, /third definition/);
});

test("define handles missing words and provider failures", async () => {
  const notFound = await defineWord("unknown", {
    fetchImpl: async () => ({ status: 404, ok: false })
  });
  assert.match(notFound, /pa jwenn definisyon/);
  await assert.rejects(
    defineWord("hello", { fetchImpl: async () => ({ status: 503, ok: false }) }),
    /Diksyonè a pa disponib/
  );
});

test("URL inspection accepts and normalizes HTTP and HTTPS links", () => {
  assert.match(inspectUrl(""), /Itilizasyon/);
  assert.equal(inspectUrl("example.com"), "🔗 Lyen valab: https://example.com/");
  assert.equal(inspectUrl("http://example.com/path"), "🔗 Lyen valab: http://example.com/path");
  assert.equal(inspectUrl("https://sub.example.com"), "🔗 Lyen valab: https://sub.example.com/");
});

test("URL inspection rejects malformed, non-web and hostless URLs", () => {
  assert.match(inspectUrl("not a url %%%"), /pa valab/);
  assert.match(inspectUrl("javascript:alert(1)"), /pa valab|HTTP\/HTTPS/);
  assert.match(inspectUrl("mailto:user@example.com"), /pa valab|HTTP\/HTTPS/);
  assert.match(inspectUrl("https://localhost"), /HTTP\/HTTPS/);
});
