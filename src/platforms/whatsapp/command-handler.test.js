"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isSelfChatMessage, hasCommandPrefix, shouldProcessWhatsAppUpsert } = require("./command-handler");

test("recognizes own direct chat by exact JID", () => {
  const sock = { user: { id: "50912345678@s.whatsapp.net" } };
  const message = { key: { fromMe: true, remoteJid: "50912345678@s.whatsapp.net" } };
  assert.equal(isSelfChatMessage(sock, message), true);
});

test("recognizes own direct chat by normalized phone JID", () => {
  const sock = { user: { id: "50912345678:12@s.whatsapp.net" } };
  const message = { key: { fromMe: true, remoteJid: "50912345678@s.whatsapp.net" } };
  assert.equal(isSelfChatMessage(sock, message), true);
});

test("does not mistake a group for a self chat", () => {
  const sock = { user: { id: "50912345678@s.whatsapp.net" } };
  const message = { key: { fromMe: true, remoteJid: "123456789-123456@g.us" } };
  assert.equal(isSelfChatMessage(sock, message), false);
});

test("recognizes configured and dot command prefixes", () => {
  const original = process.env.BOT_PREFIX;
  try {
    delete process.env.BOT_PREFIX;
    assert.equal(hasCommandPrefix("!ping"), true);
    assert.equal(hasCommandPrefix(".ping"), true);
    assert.equal(hasCommandPrefix("hello"), false);
    process.env.BOT_PREFIX = "#";
    assert.equal(hasCommandPrefix("#help"), true);
    assert.equal(hasCommandPrefix(".help"), true);
  } finally {
    if (original === undefined) delete process.env.BOT_PREFIX;
    else process.env.BOT_PREFIX = original;
  }
});

test("processes normal notify messages", () => {
  assert.equal(shouldProcessWhatsAppUpsert("notify", { key: { fromMe: false } }, 100000), true);
});

test("processes fresh outgoing append messages", () => {
  assert.equal(shouldProcessWhatsAppUpsert("append", {
    key: { fromMe: true }, messageTimestamp: 100
  }, 100000), true);
});

test("ignores stale outgoing append messages to prevent replay after reconnect", () => {
  assert.equal(shouldProcessWhatsAppUpsert("append", {
    key: { fromMe: true }, messageTimestamp: 1
  }, 100000), false);
});

test("ignores incoming append messages and append messages without timestamps", () => {
  assert.equal(shouldProcessWhatsAppUpsert("append", {
    key: { fromMe: false }, messageTimestamp: 100
  }, 100000), false);
  assert.equal(shouldProcessWhatsAppUpsert("append", {
    key: { fromMe: true }
  }, 100000), false);
});
