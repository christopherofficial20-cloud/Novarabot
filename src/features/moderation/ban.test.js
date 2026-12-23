"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-ban-test-"));
process.env.NOVARA_DATA_DIR = dataDir;
const { registerBanCommands, isBanned } = require("./ban");
const { executeCommand } = require("../../core/command-registry");
registerBanCommands();

const sock = {
  user: { id: "999:1@s.whatsapp.net" },
  groupMetadata: async () => ({ participants: [
    { id: "999:1@s.whatsapp.net", admin: "admin" },
    { id: "111:2@s.whatsapp.net", admin: null },
    { id: "222:3@s.whatsapp.net", admin: "admin" }
  ] })
};
const adminContext = extra => ({
  platform: "whatsapp", chatId: "test@g.us", isGroup: true, isAdmin: true,
  sock, args: [], mentionedJids: ["111:2@s.whatsapp.net"], ...extra
});

test("ban blocks a group member from NOVARA commands without removing them", async () => {
  const result = await executeCommand("ban", adminContext());
  assert.match(result, /pa kapab itilize kòmand NOVARA/);
  assert.equal(isBanned("test@g.us", "111:2@s.whatsapp.net"), true);
  assert.equal(isBanned("test@g.us", "111:2@s.whatsapp.net"), true);
});

test("unban restores a previously blocked member", async () => {
  await executeCommand("ban", adminContext());
  const result = await executeCommand("unban", adminContext());
  assert.match(result, /kapab itilize kòmand NOVARA nan gwoup sa a ankò/);
  assert.equal(isBanned("test@g.us", "111:2@s.whatsapp.net"), false);
});

test("ban rejects group admins and private chats", async () => {
  const adminTarget = await executeCommand("ban", adminContext({ mentionedJids: ["222:3@s.whatsapp.net"] }));
  assert.match(adminTarget, /pa kapab bloke yon admin/);
  const privateChat = await executeCommand("ban", adminContext({ chatId: "111@s.whatsapp.net", isGroup: false }));
  assert.match(privateChat, /sèlman nan gwoup WhatsApp/);
});

test("ban commands enforce admin permission", async () => {
  const result = await executeCommand("ban", adminContext({ isAdmin: false }));
  assert.match(result, /Se sèlman admin ki ka itilize command sa a/);
});
