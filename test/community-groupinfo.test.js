"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerGroupInfoCommand } = require("../src/features/community/groupinfo");
const { getCommands, executeCommand } = require("../src/core/command-registry");

registerGroupInfoCommand();

test("registers groupinfo with its alias", () => {
  const command = getCommands().find(item => item.name === "groupinfo");
  assert.ok(command);
  assert.ok(command.aliases.includes("infogroup"));
});

test("WhatsApp groupinfo returns group metadata without requiring admin", async () => {
  const result = await executeCommand("groupinfo", {
    platform: "whatsapp",
    isGroup: true,
    chatId: "group@g.us",
    isAdmin: false,
    sock: {
      groupMetadata: async () => ({
        subject: "NOVARA Community",
        desc: "Community group",
        owner: "111@s.whatsapp.net",
        participants: [
          { id: "111@s.whatsapp.net", admin: "superadmin" },
          { id: "222@s.whatsapp.net", admin: "admin" },
          { id: "333@s.whatsapp.net" }
        ]
      })
    }
  });
  assert.match(result, /NOVARA Community/);
  assert.match(result, /Manm: 3/);
  assert.match(result, /Admin: 2/);
  assert.match(result, /Pwopriyetè: 111/);
});

test("Discord groupinfo returns server details", async () => {
  const result = await executeCommand("infogroup", {
    platform: "discord",
    isGroup: true,
    guild: {
      id: "guild-123",
      name: "NOVARA Server",
      ownerId: "owner-123",
      memberCount: 42,
      createdAt: new Date("2024-01-02T00:00:00.000Z"),
      description: "A test server"
    },
    isAdmin: false
  });
  assert.match(result, /NOVARA Server/);
  assert.match(result, /Manm: 42/);
  assert.match(result, /<@owner-123>/);
  assert.match(result, /2024-01-02/);
});

test("groupinfo rejects direct messages and handles WhatsApp metadata failures", async () => {
  const direct = await executeCommand("groupinfo", { platform:"discord", isGroup:false });
  assert.match(direct, /sèvè Discord/);
  const failed = await executeCommand("groupinfo", {
    platform:"whatsapp", isGroup:true, chatId:"group@g.us",
    sock:{ groupMetadata: async () => { throw new Error("offline"); } }
  });
  assert.match(failed, /pa rive jwenn enfòmasyon gwoup la/);
});
