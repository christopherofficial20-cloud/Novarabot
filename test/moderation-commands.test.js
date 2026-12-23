"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerModerationCommands } = require("../src/features/moderation/commands");
const { getCommands, executeCommand } = require("../src/core/command-registry");

registerModerationCommands();

test("moderation migration registers the intended native commands", () => {
  const names = new Set(getCommands().map(command => command.name));
  for (const name of ["kick","promote","demote","antilink","antibadword","mute","unmute","resetlink","tagall","hidetag","warn","warnings","groupstatus"]) {
    assert.ok(names.has(name), "missing command: " + name);
  }
});

test("moderation aliases resolve to the tagall command", () => {
  const command = getCommands().find(c => c.name === "tagall");
  assert.equal(command.aliases.includes("tag"), true);
  assert.equal(command.aliases.includes("mention"), true);
});

test("moderation commands reject non-admin callers", async () => {
  const result = await executeCommand("kick", { platform:"whatsapp", isAdmin:false });
  assert.match(result, /admin/i);
});

test("WhatsApp-only group settings are not dispatched on Discord", async () => {
  assert.equal(await executeCommand("mute", { platform:"discord", isAdmin:true }), null);
});
