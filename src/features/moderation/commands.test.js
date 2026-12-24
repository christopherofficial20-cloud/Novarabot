"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-warning-test-"));
process.env.NOVARA_DATA_DIR = dataDir;

const { registerModerationCommands } = require("./commands");
const { executeCommand } = require("../../core/command-registry");
registerModerationCommands();

const target = "111:2@s.whatsapp.net";
const context = (extra = {}) => ({
  platform: "whatsapp",
  chatId: "group-one@g.us",
  isGroup: true,
  isAdmin: true,
  repliedParticipant: target,
  args: [],
  ...extra
});

test("warn increments a member's count and warnings reads it", async () => {
  const first = await executeCommand("warn", context());
  const second = await executeCommand("warn", context());
  const result = await executeCommand("warnings", context());
  assert.match(first, /1\/3/);
  assert.match(second, /2\/3/);
  assert.match(result, /2 avètisman/);
});

test("warning counts are isolated by group", async () => {
  await executeCommand("warn", context());
  const result = await executeCommand("warnings", context({ chatId: "group-two@g.us" }));
  assert.match(result, /0 avètisman/);
});

test("warning commands require a group and a target", async () => {
  const privateChat = await executeCommand("warn", context({
    chatId: "111@s.whatsapp.net",
    isGroup: false
  }));
  const noTarget = await executeCommand("warnings", context({
    repliedParticipant: null,
    mentionedJids: []
  }));
  assert.match(privateChat, /sèlman nan gwoup/);
  assert.match(noTarget, /Tag yon manm/);
});

test("warning commands enforce admin permission", async () => {
  const result = await executeCommand("warn", context({ isAdmin: false }));
  assert.match(result, /Se sèlman admin/);
});

test("warning records persist in the configured data directory", async () => {
  const isolatedGroup = "persistence-check@g.us";
  await executeCommand("warn", context({ chatId: isolatedGroup }));
  const file = path.join(dataDir, "warnings.json");
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(saved[isolatedGroup][target], 1);
});
