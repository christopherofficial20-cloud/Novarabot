"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerDeleteCommand, deleteRepliedMessage } = require("../src/features/moderation/delete");

test("delete command requires a replied-to message", async () => {
  const result = await deleteRepliedMessage({ platform:"whatsapp", isGroup:true });
  assert.match(result, /Reponn mesaj/);
});

test("WhatsApp delete requires the bot to be a group admin", async () => {
  const ctx = {
    platform:"whatsapp", isGroup:true, chatId:"group@g.us", repliedMessageId:"quoted-id",
    sock:{ user:{ id:"bot@s.whatsapp.net" }, groupMetadata:async()=>({ participants:[] }) }
  };
  const result = await deleteRepliedMessage(ctx);
  assert.match(result, /dwe admin/);
});

test("WhatsApp delete sends a delete protocol for the replied-to message", async () => {
  let sent;
  const ctx = {
    platform:"whatsapp", isGroup:true, chatId:"group@g.us", repliedMessageId:"quoted-id",
    repliedParticipant:"member@s.whatsapp.net",
    sock:{
      user:{ id:"bot@s.whatsapp.net" },
      groupMetadata:async()=>({ participants:[{ id:"bot@s.whatsapp.net", admin:"admin" }] }),
      sendMessage:async (chat, payload)=>{ sent={ chat, payload }; }
    }
  };
  assert.equal(await deleteRepliedMessage(ctx), null);
  assert.equal(sent.chat, "group@g.us");
  assert.equal(sent.payload.delete.id, "quoted-id");
  assert.equal(sent.payload.delete.fromMe, false);
});

test("Discord delete refuses when bot lacks Manage Messages", async () => {
  const ctx = {
    platform:"discord", guild:{ members:{ me:{ permissions:{ has:()=>false } } } },
    channel:{}, repliedMessageId:"quoted-id"
  };
  const result = await deleteRepliedMessage(ctx);
  assert.match(result, /Manage Messages/);
});

test("delete command registers its alias", () => {
  registerDeleteCommand();
  const { getCommands } = require("../src/core/command-registry");
  assert.ok(getCommands().some(command => command.name === "delete" && command.aliases.includes("del")));
});
