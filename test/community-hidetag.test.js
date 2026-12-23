"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerHidetagCommand } = require("../src/features/community/hidetag");
const { getCommands, executeCommand } = require("../src/core/command-registry");

registerHidetagCommand();

test("registers hidetag as a WhatsApp-only command", () => {
  const command = getCommands().find(item => item.name === "hidetag");
  assert.ok(command);
  assert.deepEqual(command.platforms, ["whatsapp"]);
});

test("hidetag mentions non-admin members and sends the message", async () => {
  let sent;
  const context = {
    platform: "whatsapp", isGroup: true, isAdmin: true, chatId: "group@g.us", text: "Bonjou tout moun",
    sock: {
      user: { id: "999:1@s.whatsapp.net" },
      groupMetadata: async () => ({ participants: [
        { id: "999:2@s.whatsapp.net", admin: "admin" },
        { id: "111@s.whatsapp.net", admin: "superadmin" },
        { id: "222@s.whatsapp.net" },
        { id: "333@s.whatsapp.net" }
      ] }),
      sendMessage: async (chatId, payload) => { sent = { chatId, payload }; }
    }
  };
  const result = await executeCommand("hidetag", context);
  assert.equal(result, null);
  assert.equal(sent.chatId, "group@g.us");
  assert.equal(sent.payload.text, "Bonjou tout moun");
  assert.deepEqual(sent.payload.mentions, ["222@s.whatsapp.net", "333@s.whatsapp.net"]);
});

test("hidetag blocks non-admins and refuses when the bot is not an admin", async () => {
  const denied = await executeCommand("hidetag", {
    platform: "whatsapp", isGroup: true, isAdmin: false, chatId: "group@g.us",
    sock: { groupMetadata: async () => ({ participants: [] }) }
  });
  assert.match(denied, /Se sèlman admin/);
  const botNotAdmin = await executeCommand("hidetag", {
    platform: "whatsapp", isGroup: true, isAdmin: true, chatId: "group@g.us",
    sock: {
      user: { id: "999@s.whatsapp.net" },
      groupMetadata: async () => ({ participants: [{ id: "999@s.whatsapp.net" }, { id: "111@s.whatsapp.net" }] })
    }
  });
  assert.match(botNotAdmin, /Fè NOVARA admin/);
});

test("hidetag rejects direct messages and Discord", async () => {
  const direct = await executeCommand("hidetag", { platform: "whatsapp", isGroup: false, chatId: "123@s.whatsapp.net" });
  assert.match(direct, /sèlman nan gwoup WhatsApp/);
  assert.equal(await executeCommand("hidetag", { platform: "discord", isGroup: true }), null);
});
