"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerAllCommands } = require("../src/core/register-commands");
const { executeCommand, getCommands } = require("../src/core/command-registry");

registerAllCommands();

test("tag alias is an admin-only WhatsApp group command", async () => {
  const command = getCommands({ platform:"whatsapp" }).find(item => item.name === "tagall");
  assert.ok(command);
  assert.ok(command.aliases.includes("tag"));
  assert.equal(command.permission, "admin");
  const denied = await executeCommand("tag", { platform:"whatsapp", isAdmin:false });
  assert.match(denied, /admin/i);
});

test("tag mentions group participants through WhatsApp without downloading quoted media", async () => {
  const sent = [];
  const sock = {
    user:{ id:"999@s.whatsapp.net" },
    groupMetadata:async () => ({ participants:[
      { id:"999@s.whatsapp.net", admin:"admin" },
      { id:"111@s.whatsapp.net" },
      { id:"222@s.whatsapp.net" }
    ]}),
    sendMessage:async (...args) => sent.push(args)
  };
  const result = await executeCommand("tag", {
    platform:"whatsapp", isAdmin:true, isGroup:true,
    chatId:"group@g.us", text:"Anons",
    sock
  });
  assert.equal(result, null);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][1].mentions, ["999@s.whatsapp.net","111@s.whatsapp.net","222@s.whatsapp.net"]);
  assert.match(sent[0][1].text, /@999 @111 @222/);
});
