const test = require("node:test");
const assert = require("node:assert/strict");
const { executeCommand, getCommandName, COMMANDS } = require("./commands");

test("command aliases resolve to canonical commands", () => {
  assert.equal(getCommandName("menu"), "help");
  assert.equal(getCommandName("STATUS"), "alive");
  assert.equal(getCommandName("blague"), "joke");
  assert.equal(getCommandName("ask"), "8ball");
  assert.equal(getCommandName("unknown"), null);
});

test("help lists all registered NOVARA commands", async () => {
  const result = await executeCommand("help");
  assert.match(result, /NOVARA/);
  for (const command of Object.keys(COMMANDS)) assert.match(result, new RegExp(command.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("WhatsApp ping and alive commands respond", async () => {
  const ping = await executeCommand("ping", [], { platform: "WhatsApp", startedAt: Date.now() });
  const alive = await executeCommand("alive", [], { platform: "WhatsApp" });
  assert.match(ping, /Pong/);
  assert.match(alive, /WhatsApp/);
});

test("utility commands return useful responses", async () => {
  assert.match(await executeCommand("uptime"), /NOVARA ap mache depi/);
  assert.match(await executeCommand("time"), /UTC/);
});

test("entertainment commands return responses", async () => {
  assert.match(await executeCommand("joke"), /😂/);
  assert.match(await executeCommand("quote"), /💡/);
  assert.match(await executeCommand("fact"), /Èske w te konnen/);
});

test("8ball requires a question and answers when provided", async () => {
  assert.match(await executeCommand("8ball"), /Itilizasyon/);
  assert.match(await executeCommand("8ball", ["Èske", "mwen", "ap", "reyisi?"]), /🎱/);
});

test("unknown commands are ignored", async () => {
  assert.equal(await executeCommand("not-a-command"), null);
});
