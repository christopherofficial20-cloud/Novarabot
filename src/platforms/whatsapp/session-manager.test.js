"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { getReconnectDelay, isPermanentStartupError } = require("./session-manager");

test("WhatsApp startup retries use bounded exponential backoff", () => {
  const previous = process.env.WHATSAPP_RECONNECT_MAX_MS;
  process.env.WHATSAPP_RECONNECT_MAX_MS = "20000";
  try {
    assert.equal(getReconnectDelay(0), 5000);
    assert.equal(getReconnectDelay(1), 10000);
    assert.equal(getReconnectDelay(2), 20000);
    assert.equal(getReconnectDelay(8), 20000);
  } finally {
    if (previous === undefined) delete process.env.WHATSAPP_RECONNECT_MAX_MS;
    else process.env.WHATSAPP_RECONNECT_MAX_MS = previous;
  }
});

test("WhatsApp rate limits use the long retry backoff", () => {
  assert.equal(getReconnectDelay(0, true), 15 * 60 * 1000);
});

test("permanent auth and encryption failures do not trigger blind retries", () => {
  assert.equal(isPermanentStartupError(new Error("WHATSAPP_AUTH_ENCRYPTION_KEY is required")), true);
  assert.equal(isPermanentStartupError(new Error("Unsupported WhatsApp auth key version: 2")), true);
  assert.equal(isPermanentStartupError(new Error("Unsupported state or unable to authenticate data")), true);
});

test("transient Neon and network errors remain retryable", () => {
  assert.equal(isPermanentStartupError(new Error("connect ETIMEDOUT")), false);
  assert.equal(isPermanentStartupError(new Error("Neon database temporarily unavailable")), false);
});
