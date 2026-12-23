const test = require("node:test");
const assert = require("node:assert/strict");
const { executeCommand, getCommandName } = require("./commands");

test("command aliases resolve to canonical commands", () => {
  assert.equal(getCommandName("menu"), "help");
  assert.equal(getCommandName("STATUS"), "alive");
  assert.equal(getCommandName("unknown"), null);
});

test("help lists the initial NOVARA WhatsApp command set", async () => {
  const result = await executeCommand("help");
  assert.match(result, /NOVARA/);
  assert.match(result, /ping/);
  assert.match(result, /owner/);
});

test("WhatsApp ping and alive commands respond", async () => {
  const ping = await executeCommand("ping", [], { platform: "WhatsApp", startedAt: Date.now() });
  const alive = await executeCommand("alive", [], { platform: "WhatsApp" });
  assert.match(ping, /Pong/);
  assert.match(alive, /WhatsApp/);
});

test("unknown commands are ignored", async () => {
  assert.equal(await executeCommand("not-a-command"), null);
});
