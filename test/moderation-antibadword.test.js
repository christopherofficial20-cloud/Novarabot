"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { containsBadword } = require("../src/features/moderation/antibadword");

test("antibadword detects whole words without matching larger words", () => {
  assert.equal(containsBadword("This message has rude-word here", ["rude-word"]), true);
  assert.equal(containsBadword("rude-wording is a different word", ["rude-word"]), false);
  assert.equal(containsBadword("ordinary conversation", ["rude-word"]), false);
});

test("antibadword handles case and multi-word phrases", () => {
  assert.equal(containsBadword("PLEASE STOP BAD PHRASE now", ["bad phrase"]), true);
  assert.equal(containsBadword("clean message", ["bad phrase"]), false);
});
