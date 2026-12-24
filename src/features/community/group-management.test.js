"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateGroupText,
  isBotGroupAdmin,
  registerGroupManagementCommands
} = require("./group-management");

function getCommands() {
  const commands = new Map();
  registerGroupManagementCommands(command => commands.set(command.name, command));
  return commands;
}

function makeContext(overrides = {}) {
  const sock = {
    user: { id: "509123:4@s.whatsapp.net" },
    groupMetadata: async () => ({
      participants: [
        { id: "509123@s.whatsapp.net", admin: "admin" },
        { id: "222222@s.whatsapp.net", admin: "admin" }
      ]
    }),
    groupUpdateSubject: async () => {},
    groupUpdateDescription: async () => {}
  };
  return {
    platform: "whatsapp",
    isGroup: true,
    isAdmin: true,
    senderId: "222222:3@s.whatsapp.net",
    chatId: "120363000000000000@g.us",
    args: ["Nou", "non"],
    sock,
    ...overrides
  };
}

test("validates non-empty group text and character limits", () => {
  assert.deepEqual(validateGroupText("  NOVARA  ", 100), { ok: true, value: "NOVARA" });
  assert.equal(validateGroupText("  ", 100).reason, "empty");
  assert.equal(validateGroupText("x".repeat(101), 100).reason, "too_long");
});

test("detects bot admin across Baileys device suffixes", () => {
  const sock = { user: { id: "509123:4@s.whatsapp.net" } };
  assert.equal(isBotGroupAdmin(sock, [{ id: "509123@s.whatsapp.net", admin: "admin" }]), true);
  assert.equal(isBotGroupAdmin(sock, [{ id: "509123@s.whatsapp.net", admin: null }]), false);
});

test("setgname updates the group subject after permission checks", async () => {
  const command = getCommands().get("setgname");
  const ctx = makeContext();
  let updated;
  ctx.sock.groupUpdateSubject = async (jid, name) => { updated = { jid, name }; };
  const result = await command.execute(ctx);
  assert.deepEqual(updated, { jid: ctx.chatId, name: "Nou non" });
  assert.match(result, /siksè/);
});

test("setgdesc updates the group description", async () => {
  const command = getCommands().get("setgdesc");
  const ctx = makeContext({ args: ["Deskripsyon", "gwoup"] });
  let updated;
  ctx.sock.groupUpdateDescription = async (jid, description) => { updated = { jid, description }; };
  await command.execute(ctx);
  assert.deepEqual(updated, { jid: ctx.chatId, description: "Deskripsyon gwoup" });
});

test("group changes are rejected when sender is not an admin", async () => {
  const command = getCommands().get("setgname");
  await assert.rejects(() => command.execute(makeContext({ isAdmin: false })), /admin gwoup la/);
});

test("group changes are rejected when sender is not listed as an actual group admin", async () => {
  const command = getCommands().get("setgname");
  const ctx = makeContext();
  ctx.sock.groupMetadata = async () => ({
    participants: [{ id: "509123@s.whatsapp.net", admin: "admin" }]
  });
  await assert.rejects(() => command.execute(ctx), /administratè aktyèl gwoup la/);
});

test("group changes are rejected when NOVARA is not an admin", async () => {
  const command = getCommands().get("setgname");
  const ctx = makeContext();
  ctx.sock.groupMetadata = async () => ({ participants: [{ id: "222222@s.whatsapp.net", admin: "admin" }] });
  await assert.rejects(() => command.execute(ctx), /Mete NOVARA kòm admin/);
});

test("setgpp requires a replied image or sticker", async () => {
  const command = getCommands().get("setgpp");
  const result = await command.execute(makeContext({ quotedMessage: null }));
  assert.match(result, /Reponn yon foto oswa yon sticker/);
});
