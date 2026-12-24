"use strict";

// Regression coverage for native community entertainment commands.

const test = require("node:test");
const assert = require("node:assert/strict");
const { registerCommunityCommands } = require("./commands");
const { executeCommand } = require("../../core/command-registry");

registerCommunityCommands();

const context = extra => ({
  platform: "whatsapp",
  args: [],
  text: "",
  mentionedJids: [],
  ...extra
});

test("community prompts return non-empty safe truth, dare, fact and quote responses", async () => {
  const cases = [
    ["truth", /.+/],
    ["dare", /.+/],
    ["fact", /.+/],
    ["quote", /.+/]
  ];
  for (const [name, pattern] of cases) {
    const result = await executeCommand(name, context({}));
    assert.equal(typeof result, "string", name);
    assert.ok(result.length > 5, name + " should return useful text");
    assert.match(result, pattern, name);
  }
});

test("insult, flirt, goodnight, roseday, shayari, stupid and wasted return safe entertainment text", async () => {
  for (const name of ["insult", "flirt", "goodnight", "roseday", "shayari", "stupid", "wasted"]) {
    const result = await executeCommand(name, context({}));
    assert.equal(typeof result, "string", name);
    assert.ok(result.trim().length > 5, name + " should return a message");
  }
  assert.match(await executeCommand("goodnight", context({})), /Bòn nwit/);
  assert.match(await executeCommand("roseday", context({})), /Rose Day/);
  assert.match(await executeCommand("wasted", context({})), /WASTED/);
});

test("eightball requires a question and answers when supplied", async () => {
  const missing = await executeCommand("eightball", context({ text: "" }));
  const answered = await executeCommand("8ball", context({ text: "Èske m ap reyisi?" }));
  assert.match(missing, /Poze yon kesyon/);
  assert.ok(answered.length > 0);
  assert.notEqual(answered, missing);
});

test("character and simp meters stay within 0-100 and explain they are entertainment", async () => {
  for (const name of ["character", "simp"]) {
    const result = await executeCommand(name, context({}));
    const score = Number(result.match(/(\d+)(?:\/100|%)/)?.[1]);
    assert.ok(Number.isInteger(score) && score >= 0 && score <= 100, name + " score must be 0-100");
    assert.match(result, /jwèt|Jwèt|amiz|karaktè|karactè/i);
  }
});

test("ship requires two distinct group members and returns two real WhatsApp mentions", async () => {
  const missing = await executeCommand("ship", context({
    chatId: "community@g.us",
    mentionedJids: ["one@s.whatsapp.net"],
    sock: { user: { id: "bot@s.whatsapp.net" }, groupMetadata: async () => ({ participants: [] }) }
  }));
  assert.match(missing, /Tag de moun diferan/);

  const duplicate = await executeCommand("ship", context({
    chatId: "community@g.us",
    mentionedJids: ["one@s.whatsapp.net", "one@s.whatsapp.net"],
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({ participants: [{ id: "one@s.whatsapp.net" }] })
    }
  }));
  assert.match(duplicate, /Tag de moun diferan/);

  const result = await executeCommand("ship", context({
    chatId: "community@g.us",
    mentionedJids: ["one@s.whatsapp.net", "two@s.whatsapp.net"],
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({ participants: [
        { id: "bot@s.whatsapp.net" },
        { id: "one@s.whatsapp.net" },
        { id: "two@s.whatsapp.net" }
      ] })
    }
  }));
  assert.equal(typeof result, "object");
  assert.deepEqual(result.mentions, ["one@s.whatsapp.net", "two@s.whatsapp.net"]);
  assert.match(result.text, /NOVARA Match/);
  assert.match(result.text, /\d+%/);
  assert.match(result.text, /amizman sèlman/);
});

test("ship rejects mentions that are not members of the current group", async () => {
  const result = await executeCommand("ship", context({
    chatId: "community@g.us",
    mentionedJids: ["one@s.whatsapp.net", "outsider@s.whatsapp.net"],
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({ participants: [
        { id: "bot@s.whatsapp.net" },
        { id: "one@s.whatsapp.net" }
      ] })
    }
  }));
  assert.match(result, /Tag de manm diferan/);
});
