"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerTagNotAdminCommand } = require("./tagnotadmin");
const { executeCommand } = require("../../core/command-registry");

registerTagNotAdminCommand();

const participants = [
  { id: "100:1@s.whatsapp.net", admin: "admin" },
  { id: "200:2@s.whatsapp.net", admin: null },
  { id: "300:3@s.whatsapp.net", admin: null },
  { id: "400:4@s.whatsapp.net", admin: "superadmin" }
];
const context = overrides => ({
  platform: "whatsapp",
  chatId: "group@g.us",
  isGroup: true,
  isAdmin: true,
  text: "Bonjou",
  sock: {
    user: { id: "100:1@s.whatsapp.net" },
    groupMetadata: async () => ({ participants })
  },
  ...overrides
});

test("tagnotadmin mentions only non-admin members", async () => {
  const result = await executeCommand("tagnotadmin", context());
  assert.deepEqual(result.mentions, ["200:2@s.whatsapp.net", "300:3@s.whatsapp.net"]);
  assert.match(result.text, /Bonjou/);
});

test("tagnotadmin rejects private chats", async () => {
  const result = await executeCommand("tagnotadmin", context({ isGroup: false, chatId: "200@s.whatsapp.net" }));
  assert.match(result, /sèlman nan gwoup WhatsApp/);
});

test("tagnotadmin requires the bot to be a group admin", async () => {
  const result = await executeCommand("tagnotadmin", context({
    sock: { user: { id: "100:1@s.whatsapp.net" }, groupMetadata: async () => ({ participants: participants.slice(1) }) }
  }));
  assert.match(result, /Mete NOVARA kòm admin/);
});

test("tagnotadmin enforces sender admin permission", async () => {
  const result = await executeCommand("tagnotadmin", context({ isAdmin: false }));
  assert.match(result, /Se sèlman admin/);
});
