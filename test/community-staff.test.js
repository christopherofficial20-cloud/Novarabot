"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerStaffCommand } = require("../src/features/community/staff");
const { getCommands, executeCommand } = require("../src/core/command-registry");

registerStaffCommand();

test("registers staff and admin aliases", () => {
  const command = getCommands().find(item => item.name === "staff");
  assert.ok(command);
  assert.deepEqual(command.aliases, ["admins", "adminlist"]);
});

test("WhatsApp staff lists group admins without requiring caller admin", async () => {
  const result = await executeCommand("staff", {
    platform: "whatsapp", isGroup: true, chatId: "group@g.us", isAdmin: false,
    sock: { groupMetadata: async () => ({
      subject: "NOVARA Community",
      participants: [
        { id: "111@s.whatsapp.net", admin: "superadmin" },
        { id: "222@s.whatsapp.net", admin: "admin" },
        { id: "333@s.whatsapp.net" }
      ]
    }) }
  });
  assert.match(result, /NOVARA Community/);
  assert.match(result, /Total: 2/);
  assert.match(result, /@111 \(Pwopriyetè\)/);
  assert.match(result, /@222/);
});

test("Discord staff lists cached administrators", async () => {
  const admins = [
    { id: "owner-1", user: { tag: "owner#0001" }, permissions: { has: p => p === "Administrator" } },
    { id: "member-2", user: { tag: "member#0002" }, permissions: { has: () => false } }
  ];
  const result = await executeCommand("admins", {
    platform: "discord", isGroup: true,
    guild: { name: "NOVARA", members: { cache: new Map(admins.map(m => [m.id, m])) } }
  });
  assert.match(result, /owner#0001/);
  assert.doesNotMatch(result, /member#0002/);
});

test("staff rejects direct messages and handles WhatsApp metadata errors", async () => {
  const direct = await executeCommand("staff", { platform: "whatsapp", isGroup: false });
  assert.match(direct, /gwoup WhatsApp/);
  const failed = await executeCommand("staff", {
    platform: "whatsapp", isGroup: true, chatId: "group@g.us",
    sock: { groupMetadata: async () => { throw new Error("offline"); } }
  });
  assert.match(failed, /pa rive jwenn lis administratè yo/);
});
