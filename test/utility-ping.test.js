"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { formatUptime, getMessageAgeMs, createPingResponse } = require("../src/features/utility/ping");
const { registerAllCommands } = require("../src/core/register-commands");
const { executeCommand, getCommands } = require("../src/core/command-registry");

registerAllCommands();

test("ping formats uptime without showing empty time units", () => {
  assert.equal(formatUptime(90061), "1d 1h 1m 1s");
  assert.equal(formatUptime(0), "0s");
});

test("ping calculates message age only for valid recent timestamps", () => {
  const now = 1_700_000_000_500;
  assert.equal(getMessageAgeMs({ messageTimestamp: 1_700_000_000 }, now), 500);
  assert.equal(getMessageAgeMs({ messageTimestamp: "invalid" }, now), null);
  assert.equal(getMessageAgeMs({ messageTimestamp: 1 }, now), null);
});

test("ping response includes status, uptime and version without external calls", () => {
  const response = createPingResponse({
    message: { messageTimestamp: 1_700_000_000 },
    uptimeSeconds: 65,
    now: 1_700_000_000_500
  });
  assert.match(response, /Pong! NOVARA aktif/);
  assert.match(response, /500 ms/);
  assert.match(response, /1m 5s/);
  assert.match(response, /Vèsyon: v/);
});

test("ping and alive aliases are registered for WhatsApp and Discord", async () => {
  const command = getCommands({ platform: "whatsapp" }).find(item => item.name === "ping");
  assert.ok(command);
  assert.ok(command.aliases.includes("alive"));
  assert.ok(getCommands({ platform: "discord" }).some(item => item.name === "ping"));
  const response = await executeCommand("alive", {
    platform: "whatsapp",
    message: { messageTimestamp: Math.floor(Date.now() / 1000) }
  });
  assert.match(response, /NOVARA aktif/);
});
