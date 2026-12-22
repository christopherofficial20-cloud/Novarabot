"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerCommand, executeCommand, getCommands } = require("../src/core/command-registry");

test("registers and executes a command through its alias", async () => {
  registerCommand({ name:"test-ping", aliases:["tp"], description:"test", execute:()=>"pong" });
  assert.equal(await executeCommand("tp", { platform:"whatsapp" }), "pong");
});

test("does not execute commands on unsupported platforms", async () => {
  registerCommand({ name:"test-wa-only", platforms:["whatsapp"], execute:()=>"wa" });
  assert.equal(await executeCommand("test-wa-only", { platform:"discord" }), null);
});

test("lists enabled commands", () => {
  assert.ok(getCommands().some(command => command.name === "test-ping"));
});

test("admin-only commands are denied without administrator context", async () => {
  registerCommand({ name:"test-admin-only", permission:"admin", execute:()=>"allowed" });
  assert.match(await executeCommand("test-admin-only", { platform:"whatsapp", isAdmin:false }), /admin/i);
});

test("admin-only commands execute with administrator context", async () => {
  registerCommand({ name:"test-admin-allowed", permission:"admin", execute:()=>"allowed" });
  assert.equal(await executeCommand("test-admin-allowed", { platform:"whatsapp", isAdmin:true }), "allowed");
});
