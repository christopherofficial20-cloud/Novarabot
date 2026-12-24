"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { getReconnectDelay, isPermanentStartupError, selectPrimarySession, selectActiveSessionRows, filterOwnedSessionRows, ownsSessionRow } = require("./session-manager");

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

test("single-session restore selects only the configured primary session", () => {
  const rows = [
    { id: "3f86e256-7ccb-4d7c-81e1-a77fe4855e68" },
    { id: "c91e386e-f359-41ff-98c4-a80aa4e75ef8" },
    { id: "13de4b04-cf2a-4895-a4b2-6f8f36979099" }
  ];
  assert.equal(
    selectPrimarySession(rows, "c91e386e-f359-41ff-98c4-a80aa4e75ef8"),
    rows[1]
  );
});

test("single-session restore fails closed when multiple sessions have no primary", () => {
  const rows = [{ id: "session-one" }, { id: "session-two" }];
  assert.throws(() => selectPrimarySession(rows, ""), /refusing to start multiple sessions/);
});

test("single-session restore fails closed when the configured primary is missing", () => {
  const rows = [{ id: "session-one" }, { id: "session-two" }];
  assert.throws(() => selectPrimarySession(rows, "unknown-session"), /not present in the session registry/);
});

test("a single registered session remains automatically restorable without extra configuration", () => {
  const row = { id: "only-session" };
  assert.equal(selectPrimarySession([row], ""), row);
});

test("multi-user restore starts only sessions explicitly marked active", () => {
  const rows = [
    { id: "legacy-primary", ownerId: "admin" },
    { id: "user-one-session", ownerId: "user_one", isActive: true },
    { id: "user-two-session", ownerId: "user_two", isActive: true },
    { id: "dormant-session", ownerId: "user_three", isActive: false }
  ];
  assert.deepEqual(selectActiveSessionRows(rows).map(row => row.id), [
    "user-one-session", "user-two-session"
  ]);
});

test("session listing exposes only rows owned by the authenticated user", () => {
  const rows = [
    { id: "session-user-one", ownerId: "user_one", isActive: true },
    { id: "session-user-two", ownerId: "user_two", isActive: true },
    { id: "session-admin", ownerId: "admin", isActive: false }
  ];
  assert.deepEqual(
    filterOwnedSessionRows(rows, "user_one").map(row => row.id),
    ["session-user-one"]
  );
  assert.deepEqual(filterOwnedSessionRows(rows, "unknown_user"), []);
});

test("session detail and pairing authorization reject another user's session", () => {
  const rows = [
    { id: "session-user-one", ownerId: "user_one" },
    { id: "session-user-two", ownerId: "user_two" }
  ];
  assert.equal(ownsSessionRow(rows, "session-user-one", "user_one"), true);
  assert.equal(ownsSessionRow(rows, "session-user-one", "user_two"), false);
  assert.equal(ownsSessionRow(rows, "session-user-two", "user_one"), false);
  assert.throws(() => ownsSessionRow(rows, "bad/id", "user_one"), /Invalid WhatsApp session ID/);
});
