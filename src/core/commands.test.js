const test = require("node:test");
const assert = require("node:assert/strict");
const { executeCommand, getCommandName, COMMANDS } = require("./commands");

test("command aliases resolve to canonical commands", () => {
  assert.equal(getCommandName("menu"), "help");
  assert.equal(getCommandName("STATUS"), "alive");
  assert.equal(getCommandName("blague"), "joke");
  assert.equal(getCommandName("ask"), "8ball");
  assert.equal(getCommandName("verite"), "truth");
  assert.equal(getCommandName("defi"), "dare");
  assert.equal(getCommandName("quiz"), "trivia");
  assert.equal(getCommandName("repons"), "answer");
  assert.equal(getCommandName("flip"), "coinflip");
  assert.equal(getCommandName("dice"), "roll");
  assert.equal(getCommandName("pick"), "choose");
  assert.equal(getCommandName("backwards"), "reverse");
  assert.equal(getCommandName("length"), "count");
  assert.equal(getCommandName("unknown"), null);
});

test("help lists all registered NOVARA commands", async () => {
  const result = await executeCommand("help");
  assert.match(result, /NOVARA/);
  for (const command of Object.keys(COMMANDS)) assert.ok(result.includes(command));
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

test("truth and dare commands return safe prompts", async () => {
  assert.match(await executeCommand("truth"), /VERITE/);
  assert.match(await executeCommand("dare"), /DEFI/);
});

test("trivia starts per chat and answer resolves the active question", async () => {
  const context = { chatId: "test-chat-1" };
  const question = await executeCommand("trivia", [], context);
  assert.match(question, /TRIVIA NOVARA/);
  assert.match(question, /!answer A/);
  const answer = await executeCommand("answer", ["A"], context);
  assert.match(answer, /Bon repons|Se pa sa/);
  assert.match(await executeCommand("answer", ["A"], context), /Pa gen kesyon trivia aktif/);
});

test("trivia games are isolated by chat", async () => {
  const first = { chatId: "chat-a" };
  const second = { chatId: "chat-b" };
  await executeCommand("trivia", [], first);
  assert.match(await executeCommand("answer", ["B"], second), /Pa gen kesyon trivia aktif/);
});

test("offline utility commands validate and return results", async () => {
  assert.match(await executeCommand("coinflip"), /PILE|FAS/);
  assert.match(await executeCommand("roll"), /zo 6 fas/);
  assert.match(await executeCommand("roll", ["1"]), /2-1000/);
  assert.match(await executeCommand("choose", ["wouj,", "ble"], {}), /Mwen chwazi: (wouj|ble)/);
  assert.match(await executeCommand("choose", ["yon sèl opsyon"]), /Itilizasyon/);
  assert.equal(await executeCommand("reverse", ["NOVARA"]), "ARAVON");
  assert.match(await executeCommand("count", ["Bon", "jou"]), /2 mo/);
});

test("unknown commands are ignored", async () => {
  assert.equal(await executeCommand("not-a-command"), null);
});
