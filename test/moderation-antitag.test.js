"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { countMentions, isMassTag } = require("../src/features/moderation/antitag");

test("antitag counts unique WhatsApp mentions and numeric tag patterns", () => {
  const message = { message:{ extendedTextMessage:{ contextInfo:{ mentionedJid:["1@s.whatsapp.net","2@s.whatsapp.net","1@s.whatsapp.net"] } } } };
  assert.equal(countMentions(message, ""), 2);
  assert.equal(countMentions({}, "@123456789 @123456789 @987654321"), 2);
});

test("antitag requires a large share of a group or at least ten numeric tags", () => {
  assert.equal(isMassTag(2, 10), false);
  assert.equal(isMassTag(5, 10), true);
  assert.equal(isMassTag(10, 100), true);
  assert.equal(isMassTag(0, 0), false);
});
