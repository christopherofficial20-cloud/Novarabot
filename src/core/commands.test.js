const test = require("node:test");
const assert = require("node:assert/strict");
const { executeCommand, getCommandName } = require("./commands");

test("command aliases resolve to canonical commands", () => {
  assert.equal(getCommandName("menu"), "help");
  assert.equal(getCommandName("STATUS"), "alive");
  assert.equal(getCommandName("unknown"), null);
});

test("help lists the initial NOVARA command set", async () => {
  const result = await executeCommand("help");
  assert.match(result, /NOVARA/);
  assert.match(result, /ping/);
  assert.match(result, /owner/);
});

test("ping and alive respond on both platform adapters", async () => {
  const ping = await executeCommand("ping", [], { platform: "WhatsApp", startedAt: Date.now() });
  const alive = await executeCommand("alive", [], { platform: "Discord" });
  assert.match(ping, /Pong/);
  assert.match(alive, /Discord/);
});

test("unknown commands are ignored", async () => {
  assert.equal(await executeCommand("not-a-command"), null);
});
