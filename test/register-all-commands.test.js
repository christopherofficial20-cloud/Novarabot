"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerAllCommands } = require("../src/core/register-commands");
const { getCommands } = require("../src/core/command-registry");

test("registers all native feature modules without duplicate command names", () => {
  assert.doesNotThrow(() => registerAllCommands());
  const commands = getCommands();
  const names = commands.map(command => command.name);
  assert.equal(new Set(names).size, names.length, "command names must be unique");
  for (const name of ["owner", "joke", "kick", "weather", "trivia", "ship", "gif", "meme", "autostatus", "clear", "mention", "pmblocker"]) {
    assert.ok(names.includes(name), name + " should be registered");
  }
});
