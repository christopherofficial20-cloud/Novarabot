"use strict";

// Keep community lifecycle test fixtures independent from one another.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-community-lifecycle-"));
process.env.NOVARA_DATA_DIR = dataDir;

const { registerCommand, executeCommand } = require("../../core/command-registry");
const welcome = require("./welcome");
const goodbye = require("./goodbye");
const { registerStaffCommand } = require("./staff");
const { registerHidetagCommand } = require("./hidetag");
const topmembers = require("./topmembers");

welcome.registerWelcomeCommand();
goodbye.registerGoodbyeCommand();
registerStaffCommand();
registerHidetagCommand();
topmembers.registerTopMembersCommand();

const groupId = "community-test@g.us";
const botId = "100@s.whatsapp.net";
const adminId = "200@s.whatsapp.net";
const memberId = "300@s.whatsapp.net";
const participants = [
  { id: botId, admin: "admin" },
  { id: adminId, admin: "superadmin" },
  { id: memberId, admin: null }
];
const context = extra => ({
  platform: "whatsapp",
  chatId: groupId,
  isGroup: true,
  isAdmin: true,
  args: [],
  text: "Bonjou tout moun",
  sock: {
    user: { id: botId },
    groupMetadata: async () => ({ subject: "NOVARA Community", desc: "Yon gwoup tès", participants })
  },
  ...extra
});

test("welcome and goodbye configurations are isolated per group and disabled by default", () => {
  assert.deepEqual(welcome.getWelcomeConfig(groupId), { enabled: false, message: "" });
  assert.deepEqual(goodbye.getGoodbyeConfig(groupId), { enabled: false, message: "" });
  welcome.updateWelcomeConfig(groupId, { enabled: true });
  goodbye.updateGoodbyeConfig(groupId, { enabled: true });
  assert.equal(welcome.getWelcomeConfig(groupId).enabled, true);
  assert.equal(goodbye.getGoodbyeConfig(groupId).enabled, true);
  assert.equal(welcome.getWelcomeConfig("other@g.us").enabled, false);
  assert.equal(goodbye.getGoodbyeConfig("other@g.us").enabled, false);
});

test("welcome templates replace user, group and description placeholders", () => {
  assert.equal(
    welcome.renderWelcomeMessage("Bonjou {user}, antre {group}: {description}", "@300", "NOVARA", "Règ gwoup la"),
    "Bonjou @300, antre NOVARA: Règ gwoup la"
  );
});

test("welcome sends one mention for each joining member only when enabled", async () => {
  welcome.updateWelcomeConfig(groupId, { enabled: false, message: "" });
  const sent = [];
  const sock = {
    groupMetadata: async () => ({ subject: "NOVARA", desc: "Byenveni", participants }),
    sendMessage: async (...args) => sent.push(args)
  };
  await welcome.handleWelcomeJoin(sock, groupId, [memberId]);
  assert.equal(sent.length, 0);

  welcome.updateWelcomeConfig(groupId, { enabled: true, message: "Byenveni {user} nan {group}: {description}" });
  await welcome.handleWelcomeJoin(sock, groupId, [memberId]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], groupId);
  assert.deepEqual(sent[0][1].mentions, [memberId]);
  assert.match(sent[0][1].text, /@300 nan NOVARA: Byenveni/);
});

test("goodbye sends a departure message with a mention only when enabled", async () => {
  const sent = [];
  const sock = {
    groupMetadata: async () => ({ subject: "NOVARA" }),
    sendMessage: async (...args) => sent.push(args)
  };
  goodbye.updateGoodbyeConfig(groupId, { enabled: true, message: "Orevwa {user}, kite {group}" });
  await goodbye.handleGoodbyeLeave(sock, groupId, [{ id: memberId }]);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1].mentions, [memberId]);
  assert.match(sent[0][1].text, /Orevwa @300, kite NOVARA/);
});

test("welcome and goodbye ignore non-group IDs and reject invalid templates", async () => {
  const sent = [];
  const sock = {
    groupMetadata: async () => ({ subject: "NOVARA" }),
    sendMessage: async (...args) => sent.push(args)
  };
  await welcome.handleWelcomeJoin(sock, "private@s.whatsapp.net", [memberId]);
  await goodbye.handleGoodbyeLeave(sock, "private@s.whatsapp.net", [memberId]);
  const long = "x".repeat(501);
  const setWelcome = await executeCommand("welcome", context({ args: ["set", long] }));
  const setGoodbye = await executeCommand("goodbye", context({ args: ["set", long] }));
  assert.equal(sent.length, 0);
  assert.match(setWelcome, /500 karaktè/);
  assert.match(setGoodbye, /500 karaktè/);
});

test("welcome and goodbye commands support on, off, set, reset and status", async () => {
  welcome.updateWelcomeConfig(groupId, { enabled: false, message: "" });
  goodbye.updateGoodbyeConfig(groupId, { enabled: false, message: "" });
  for (const name of ["welcome", "goodbye"]) {
    assert.match(await executeCommand(name, context({ args: ["get"] })), /OFF/);
    assert.match(await executeCommand(name, context({ args: ["on"] })), /aktive/);
    assert.equal((name === "welcome" ? welcome.getWelcomeConfig(groupId) : goodbye.getGoodbyeConfig(groupId)).enabled, true);
    assert.match(await executeCommand(name, context({ args: ["set", "Bonjou", "{user}"] })), /anrejistre/);
    assert.match(await executeCommand(name, context({ args: ["reset"] })), /default/);
    assert.match(await executeCommand(name, context({ args: ["off"] })), /dezaktive/);
  }
});

test("staff lists WhatsApp admins and Discord administrators", async () => {
  const wa = await executeCommand("staff", context({}));
  assert.match(wa, /ADMINISTRATÈ GWOUP WHATSAPP/);
  assert.match(wa, /@200/);
  assert.match(wa, /Total: 2/);

  const discord = await executeCommand("admins", {
    platform: "discord",
    isGroup: true,
    guild: {
      id: "guild-1",
      name: "NOVARA Discord",
      members: { cache: new Map([
        ["a", { id: "a", user: { tag: "admin#0001" }, permissions: { has: p => p === "Administrator" } }],
        ["u", { id: "u", user: { tag: "user#0001" }, permissions: { has: () => false } }]
      ]) }
    }
  });
  assert.match(discord, /DISCORD SERVER ADMINISTRATORS/);
  assert.match(discord, /admin#0001/);
  assert.doesNotMatch(discord, /user#0001/);
});

test("hidetag mentions non-admin members only and requires both user and bot admin", async () => {
  const sent = [];
  const sock = {
    user: { id: botId },
    groupMetadata: async () => ({ participants }),
    sendMessage: async (...args) => sent.push(args)
  };
  const result = await executeCommand("hidetag", context({ sock }));
  assert.equal(result, null);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1].mentions, [memberId]);
  assert.match(sent[0][1].text, /Bonjou tout moun/);

  const noUserAdmin = await executeCommand("hidetag", context({ isAdmin: false, sock }));
  assert.match(noUserAdmin, /Se sèlman admin/);
  const noBotAdmin = await executeCommand("hidetag", context({
    sock: { ...sock, groupMetadata: async () => ({ participants: [{ id: botId, admin: null }, { id: memberId }] }) }
  }));
  assert.match(noBotAdmin, /Fè NOVARA admin/);
  assert.equal(sent.length, 1);
});

test("topmembers counts only incoming group messages and ranks members per group", async () => {
  assert.equal(topmembers.incrementMessageCount({ key: { remoteJid: groupId, participant: memberId } }), true);
  assert.equal(topmembers.incrementMessageCount({ key: { remoteJid: groupId, participant: memberId } }), true);
  assert.equal(topmembers.incrementMessageCount({ key: { remoteJid: groupId, participant: adminId } }), true);
  assert.equal(topmembers.incrementMessageCount({ key: { remoteJid: groupId, participant: botId, fromMe: true } }), false);
  assert.equal(topmembers.incrementMessageCount({ key: { remoteJid: "private@s.whatsapp.net", participant: memberId } }), false);
  assert.deepEqual(topmembers.getTopMembers(groupId), [
    { id: memberId, count: 2 },
    { id: adminId, count: 1 }
  ]);
  assert.deepEqual(topmembers.getTopMembers("other@g.us"), []);
});

test("topmembers sends a bounded mention list and handles empty groups", async () => {
  const sent = [];
  const sock = { sendMessage: async (...args) => sent.push(args) };
  const empty = await executeCommand("topmembers", context({ chatId: "empty@g.us", sock }));
  assert.match(empty, /Pa gen aktivite/);

  const result = await executeCommand("topmembers", context({ sock }));
  assert.equal(result, null);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1].mentions, [memberId, adminId]);
  assert.match(sent[0][1].text, /Top manm gwoup la/);
});
