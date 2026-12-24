"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-mention-"));
process.env.NOVARA_DATA_DIR = dir;
const { getMentionConfig, setMentionConfig, handleMentionReply, registerMentionCommand, normalizeJid } = require("../src/features/utility/mention");
const { executeCommand } = require("../src/core/command-registry");

registerMentionCommand();

test("mention defaults off and stores configuration separately per session", () => {
  assert.deepEqual(getMentionConfig("session_one"), { enabled:false });
  setMentionConfig("session_one", true);
  assert.deepEqual(getMentionConfig("session_one"), { enabled:true });
  assert.deepEqual(getMentionConfig("session_two"), { enabled:false });
  assert.throws(() => setMentionConfig("../escape", true), /pa valab/);
  assert.equal(normalizeJid("12345:7@s.whatsapp.net"), "12345@s.whatsapp.net");
});

test("mention command is owner-only and supports on, off and status", async () => {
  const denied = await executeCommand("mention", { platform:"whatsapp", args:["on"], sessionId:"session_three", isOwner:false });
  assert.match(denied, /owner/);
  const enabled = await executeCommand("mention", { platform:"whatsapp", args:["on"], sessionId:"session_three", isOwner:true });
  assert.match(enabled, /aktive/);
  const status = await executeCommand("mention", { platform:"whatsapp", args:["status"], sessionId:"session_three", isOwner:true });
  assert.match(status, /ON/);
  const disabled = await executeCommand("mention", { platform:"whatsapp", args:["off"], sessionId:"session_three", isOwner:true });
  assert.match(disabled, /dezaktive/);
});

test("mention handler replies only to an explicit bot tag in a group when enabled", async () => {
  const sent = [];
  const sock = { user:{ id:"12345:7@s.whatsapp.net" }, sendMessage:async (...args)=>sent.push(args) };
  const message = {
    key:{ remoteJid:"group@g.us", fromMe:false, id:"m1" },
    message:{ extendedTextMessage:{ contextInfo:{ mentionedJid:["12345@s.whatsapp.net"] } } }
  };
  assert.equal(await handleMentionReply(sock, message, "session_one"), true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1].text, "Hi 👋");
  assert.equal(await handleMentionReply(sock, { ...message, key:{ ...message.key, remoteJid:"12345@s.whatsapp.net" } }, "session_one"), false);
  assert.equal(await handleMentionReply(sock, { ...message, key:{ ...message.key, fromMe:true } }, "session_one"), false);
  assert.equal(await handleMentionReply(sock, { ...message, message:{ conversation:"hello" } }, "session_one"), false);
});

test.after(() => fs.rmSync(dir, { recursive:true, force:true }));
