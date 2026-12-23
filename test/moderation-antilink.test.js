"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isLinkMessage } = require("../src/features/moderation/antilink");

test("antilink detects common URL forms", () => {
  for (const value of ["https://example.com/path", "www.example.com", "example.org", "t.me/example"]) {
    assert.equal(isLinkMessage(value), true, value);
  }
});

test("antilink ignores ordinary text without a domain or URL", () => {
  for (const value of ["Bonjou tout moun", "M ap vini pita", "mete lyen an isit"]) {
    assert.equal(isLinkMessage(value), false, value);
  }
});
