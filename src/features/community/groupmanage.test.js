"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  registerGroupManageCommands,
  updateGroupDescription,
  updateGroupName,
  updateGroupPhoto
} = require("./groupmanage");
const { executeCommand } = require("../../core/command-registry");

registerGroupManageCommands();

function makeContext(overrides = {}) {
  const calls = [];
  const participants = [
    { id: "111:1@s.whatsapp.net", admin: "superadmin" },
    { id: "222:2@s.whatsapp.net", admin: "admin" }
  ];
  const ctx = {
    platform: "whatsapp",
    isGroup: true,
    chatId: "group@g.us",
    senderId: "222:2@s.whatsapp.net",
    text: "",
    quotedMessage: null,
    sock: {
      user: { id: "111:1@s.whatsapp.net" },
      groupMetadata: async () => ({ participants }),
      groupUpdateDescription: async (...args) => calls.push(["description", ...args]),
      groupUpdateSubject: async (...args) => calls.push(["subject", ...args]),
      updateProfilePicture: async (...args) => calls.push(["photo", ...args])
    },
    calls,
    ...overrides
  };
  return ctx;
}

test("setgdesc updates a group description for a group admin", async () => {
  const ctx = makeContext({ text: "Nouvo deskripsyon" });
  assert.equal(await executeCommand("setgdesc", ctx), "✅ Deskripsyon gwoup la mete ajou.");
  assert.deepEqual(ctx.calls, [["description", "group@g.us", "Nouvo deskripsyon"]]);
});

test("setgname updates a group subject for a group admin", async () => {
  const ctx = makeContext({ text: "Nouvo non" });
  assert.equal(await executeCommand("setgname", ctx), "✅ Non gwoup la mete ajou.");
  assert.deepEqual(ctx.calls, [["subject", "group@g.us", "Nouvo non"]]);
});

test("group management commands reject private chats", async () => {
  const ctx = makeContext({ isGroup: false, chatId: "222@s.whatsapp.net", text: "Test" });
  await assert.rejects(() => executeCommand("setgname", ctx), /sèlman nan gwoup WhatsApp/);
});

test("group management requires the sender to be a real group admin", async () => {
  const ctx = makeContext({ senderId: "333:3@s.whatsapp.net", text: "Test" });
  await assert.rejects(() => executeCommand("setgdesc", ctx), /Se administratè gwoup la sèlman/);
});

test("group management requires NOVARA to be a group admin", async () => {
  const ctx = makeContext({
    text: "Test",
    sock: {
      user: { id: "444:4@s.whatsapp.net" },
      groupMetadata: async () => ({ participants: [{ id: "222:2@s.whatsapp.net", admin: "admin" }] }),
      groupUpdateDescription: async () => {}
    }
  });
  await assert.rejects(() => executeCommand("setgdesc", ctx), /Mete NOVARA kòm administratè/);
});

test("setgdesc rejects an empty description and oversized input", async () => {
  assert.match(await updateGroupDescription(makeContext()), /Itilizasyon/);
  assert.match(await updateGroupDescription(makeContext({ text: "x".repeat(2049) })), /twò long/);
});

test("setgname rejects an oversized subject", async () => {
  assert.match(await updateGroupName(makeContext({ text: "x".repeat(101) })), /twò long/);
});

test("setgpp asks for a quoted image or sticker", async () => {
  assert.match(await updateGroupPhoto(makeContext()), /Reponn yon foto oswa sticker/);
});
