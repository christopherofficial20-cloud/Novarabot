const test = require("node:test");
const assert = require("node:assert/strict");
const { executeCommand, getCommandName, COMMANDS } = require("./commands");

test("command aliases resolve to canonical commands", () => {
  assert.equal(getCommandName("menu"), "help");
  assert.equal(getCommandName("STATUS"), "alive");
  assert.equal(getCommandName("blague"), "joke");
  assert.equal(getCommandName("ask"), "8ball");
  assert.equal(getCommandName("verite"), "truth");
  assert.equal(getCommandName("defi"), "dare");
  assert.equal(getCommandName("quiz"), "trivia");
  assert.equal(getCommandName("repons"), "answer");
  assert.equal(getCommandName("flip"), "coinflip");
  assert.equal(getCommandName("dice"), "roll");
  assert.equal(getCommandName("pick"), "choose");
  assert.equal(getCommandName("backwards"), "reverse");
  assert.equal(getCommandName("length"), "count");
  assert.equal(getCommandName("remove"), "kick");
  assert.equal(getCommandName("admin"), "promote");
  assert.equal(getCommandName("unadmin"), "demote");
  assert.equal(getCommandName("everyone"), "tagall");
  assert.equal(getCommandName("infogroup"), "groupinfo");
  assert.equal(getCommandName("konpliman"), "compliment");
  assert.equal(getCommandName("gentleroast"), "roast");
  assert.equal(getCommandName("karakte"), "character");
  assert.equal(getCommandName("match"), "ship");
  assert.equal(getCommandName("unknown"), null);
});

test("help lists all registered NOVARA commands", async () => {
  const result = await executeCommand("help");
  assert.match(result, /NOVARA/);
  for (const command of Object.keys(COMMANDS)) assert.ok(result.includes(command));
});

test("WhatsApp ping and alive commands respond", async () => {
  const ping = await executeCommand("ping", [], { platform: "WhatsApp", startedAt: Date.now() });
  const alive = await executeCommand("alive", [], { platform: "WhatsApp" });
  assert.match(ping, /Pong/);
  assert.match(alive, /WhatsApp/);
});

test("utility commands return useful responses", async () => {
  assert.match(await executeCommand("uptime"), /NOVARA ap mache depi/);
  assert.match(await executeCommand("time"), /UTC/);
});

test("entertainment commands return responses", async () => {
  assert.match(await executeCommand("joke"), /😂/);
  assert.match(await executeCommand("quote"), /💡/);
  assert.match(await executeCommand("fact"), /Èske w te konnen/);
});

test("8ball requires a question and answers when provided", async () => {
  assert.match(await executeCommand("8ball"), /Itilizasyon/);
  assert.match(await executeCommand("8ball", ["Èske", "mwen", "ap", "reyisi?"]), /🎱/);
});

test("truth and dare commands return safe prompts", async () => {
  assert.match(await executeCommand("truth"), /VERITE/);
  assert.match(await executeCommand("dare"), /DEFI/);
});

test("trivia starts per chat and answer resolves the active question", async () => {
  const context = { chatId: "test-chat-1" };
  const question = await executeCommand("trivia", [], context);
  assert.match(question, /TRIVIA NOVARA/);
  assert.match(question, /!answer A/);
  const answer = await executeCommand("answer", ["A"], context);
  assert.match(answer, /Bon repons|Se pa sa/);
  assert.match(await executeCommand("answer", ["A"], context), /Pa gen kesyon trivia aktif/);
});

test("trivia games are isolated by chat", async () => {
  const first = { chatId: "chat-a" };
  const second = { chatId: "chat-b" };
  await executeCommand("trivia", [], first);
  assert.match(await executeCommand("answer", ["B"], second), /Pa gen kesyon trivia aktif/);
});

test("offline utility commands validate and return results", async () => {
  assert.match(await executeCommand("coinflip"), /PILE|FAS/);
  assert.match(await executeCommand("roll"), /zo 6 fas/);
  assert.match(await executeCommand("roll", ["1"]), /2-1000/);
  assert.match(await executeCommand("choose", ["wouj,", "ble"], {}), /Mwen chwazi: (wouj|ble)/);
  assert.match(await executeCommand("choose", ["yon sèl opsyon"]), /Itilizasyon/);
  assert.equal(await executeCommand("reverse", ["NOVARA"]), "ARAVON");
  assert.match(await executeCommand("count", ["Bon", "jou"]), /2 mo/);
});

test("group commands reject private chats", async () => {
  assert.match(await executeCommand("groupinfo", [], { chatId: "123@s.whatsapp.net" }), /sèlman nan gwoup/);
  assert.match(await executeCommand("kick", [], { chatId: "123@s.whatsapp.net" }), /sèlman nan gwoup/);
});

test("groupinfo returns metadata only after bot admin check", async () => {
  const sock = {
    user: { id: "999:1@s.whatsapp.net" },
    groupMetadata: async () => ({
      subject: "NOVARA Test",
      participants: [
        { id: "999:1@s.whatsapp.net", admin: "admin" },
        { id: "111:2@s.whatsapp.net", admin: null },
        { id: "222:3@s.whatsapp.net", admin: "superadmin" }
      ]
    })
  };
  const result = await executeCommand("groupinfo", [], {
    chatId: "group@g.us", senderJid: "111:2@s.whatsapp.net", sock
  });
  assert.match(result, /NOVARA Test/);
  assert.match(result, /Manm: 3/);
  const denied = await executeCommand("tagall", [], {
    chatId: "group@g.us", senderJid: "111:2@s.whatsapp.net",
    sock: { ...sock, user: { id: "999:1@s.whatsapp.net" } }
  });
  assert.match(denied, /admin gwoup la/);
});

test("group admin actions require bot and sender admin rights", async () => {
  let action;
  const participants = [
    { id: "999:1@s.whatsapp.net", admin: "admin" },
    { id: "111:2@s.whatsapp.net", admin: "admin" },
    { id: "333:4@s.whatsapp.net", admin: null }
  ];
  const sock = {
    user: { id: "999:1@s.whatsapp.net" },
    groupMetadata: async () => ({ subject: "Test", participants }),
    groupParticipantsUpdate: async (group, targets, type) => {
      action = { group, targets, type };
      return [];
    }
  };
  const result = await executeCommand("kick", [], {
    chatId: "group@g.us", senderJid: "111:2@s.whatsapp.net",
    mentionedJids: ["333:4@s.whatsapp.net"], sock
  });
  assert.match(result, /retire nan gwoup la/);
  assert.deepEqual(action, {
    group: "group@g.us", targets: ["333:4@s.whatsapp.net"], type: "remove"
  });
});

test("tagall returns explicit WhatsApp mentions", async () => {
  const sock = {
    user: { id: "999:1@s.whatsapp.net" },
    groupMetadata: async () => ({
      participants: [
        { id: "999:1@s.whatsapp.net", admin: "admin" },
        { id: "111:2@s.whatsapp.net", admin: null }
      ]
    })
  };
  const result = await executeCommand("tagall", [], {
    chatId: "group@g.us", senderJid: "999:1@s.whatsapp.net", sock
  });
  assert.deepEqual(result.mentions, ["999:1@s.whatsapp.net", "111:2@s.whatsapp.net"]);
  assert.match(result.text, /ATANSYON TOUT MOUN/);
});

test("social commands require a mentioned target and return safe playful text", async () => {
  assert.match(await executeCommand("compliment"), /Mansyone yon moun/);
  assert.match(await executeCommand("roast"), /Mansyone yon moun/);
  assert.match(await executeCommand("character"), /Mansyone yon moun/);
  for (const command of ["compliment", "roast", "character"]) {
    const result = await executeCommand(command, [], { mentionedJids: ["12345@s.whatsapp.net"] });
    assert.deepEqual(result.mentions, ["12345@s.whatsapp.net"]);
    assert.match(result.text, /@12345/);
  }
  const character = await executeCommand("character", [], { mentionedJids: ["12345@s.whatsapp.net"] });
  assert.match(character.text, /jwèt|ANALIZ AMIZAN/);
});

test("ship works only in groups and selects two different members", async () => {
  assert.match(await executeCommand("ship", [], { chatId: "123@s.whatsapp.net" }), /sèlman nan gwoup/);
  const sock = {
    user: { id: "bot@s.whatsapp.net" },
    groupMetadata: async () => ({
      participants: [
        { id: "bot@s.whatsapp.net" },
        { id: "111@s.whatsapp.net" },
        { id: "222@s.whatsapp.net" }
      ]
    })
  };
  const result = await executeCommand("ship", [], { chatId: "group@g.us", sock });
  assert.deepEqual(result.mentions.length, 2);
  assert.notEqual(result.mentions[0], result.mentions[1]);
  assert.match(result.text, /konpatibilite/);
});

test("unknown commands are ignored", async () => {
  assert.equal(await executeCommand("not-a-command"), null);
});
