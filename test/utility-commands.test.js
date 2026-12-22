"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { inspectUrl } = require("../src/features/utility/commands");

test("URL command normalizes HTTPS links", () => {
  assert.equal(inspectUrl("example.com"), "🔗 Lyen valab: https://example.com/");
});

test("URL command rejects non-web protocols", () => {
  assert.equal(inspectUrl("javascript:alert(1)"), "URL sa a pa valab.");
});

test("URL command gives usage when input is missing", () => {
  assert.match(inspectUrl(""), /Itilizasyon/);
});
