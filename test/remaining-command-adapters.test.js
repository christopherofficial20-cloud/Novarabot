"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { registerAllCommands } = require("../src/core/register-commands");
const { getCommands, executeCommand } = require("../src/core/command-registry");

registerAllCommands();

test("all remaining legacy command names have a NOVARA-native handler or alias", () => {
  const commands = getCommands({ platform: "whatsapp" });
  const available = new Set(commands.flatMap(command => [command.name, ...(command.aliases || [])]));
  const expected = [
    "autostatus", "clearsession", "cleartmp", "igs", "imagine", "misc",
    "pair", "pmblocker", "remini", "removebg", "song", "sora", "spotify",
    "ss", "stickertelegram", "sudo", "tts", "twitter", "update", "video",
    "viewonce", "vv2"
  ];
  for (const name of expected) assert.ok(available.has(name), "." + name + " must be registered");
});

test("dangerous legacy commands fail closed and preserve sessions and files", async () => {
  const calls = [];
  const context = {
    platform: "whatsapp",
    isOwner: true,
    sessionId: "adapter-test",
    chatId: "test@s.whatsapp.net",
    sock: {
      logout: async () => calls.push("logout"),
      end: async () => calls.push("end"),
      sendMessage: async () => calls.push("sendMessage")
    },
    args: []
  };
  const clearSession = await executeCommand("clearsession", context);
  const clearTmp = await executeCommand("cleartmp", context);
  assert.match(clearSession, /dezaktive|efase|sesyon/i);
  assert.match(clearTmp, /pa gen fichye|poko aktive|anyè/i);
  assert.deepEqual(calls, []);
});

test("view-once commands explain privacy and never access message media", async () => {
  const context = { platform: "whatsapp", isOwner: false, args: [], message: null, sock: null };
  for (const name of ["viewonce", "vv2"]) {
    const result = await executeCommand(name, context);
    assert.match(result, /vi prive|View Once/i);
    assert.match(result, /pa telechaje|pa kontoune/i);
  }
});

test("provider-dependent commands fail closed without invoking arbitrary services", async () => {
  const context = { platform: "whatsapp", isOwner: true, args: ["sample text"], text: "sample text", chatId: "test@s.whatsapp.net", sock: { sendMessage: async () => { throw new Error("unexpected send"); } } };
  const inputs = {
    ss: ["https://example.com"],
    tts: ["sample text"],
    twitter: ["https://x.com/example/status/1"]
  };
  for (const name of ["imagine", "remini", "removebg", "sora", "spotify", "ss", "stickertelegram", "tts", "twitter"]) {
    const result = await executeCommand(name, { ...context, args: inputs[name] || [] });
    assert.match(result, /poko disponib|poko aktive|dezaktive|pa gen|verifye/i, name);
  }
});
