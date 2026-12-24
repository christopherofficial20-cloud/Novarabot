"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "novara-warning-test-"));
process.env.NOVARA_DATA_DIR = dataDir;

const { registerModerationCommands } = require("./commands");
const { executeCommand } = require("../../core/command-registry");
registerModerationCommands();

const target = "111:2@s.whatsapp.net";
const context = (extra = {}) => ({
  platform: "whatsapp",
  chatId: "group-one@g.us",
  isGroup: true,
  isAdmin: true,
  repliedParticipant: target,
  args: [],
  ...extra
});

test("warn increments a member's count and warnings reads it", async () => {
  const first = await executeCommand("warn", context());
  const second = await executeCommand("warn", context());
  const result = await executeCommand("warnings", context());
  assert.match(first, /1\/3/);
  assert.match(second, /2\/3/);
  assert.match(result, /2 avètisman/);
});

test("warning counts are isolated by group", async () => {
  await executeCommand("warn", context());
  const result = await executeCommand("warnings", context({ chatId: "group-two@g.us" }));
  assert.match(result, /0 avètisman/);
});

test("warning commands require a group and a target", async () => {
  const privateChat = await executeCommand("warn", context({
    chatId: "111@s.whatsapp.net",
    isGroup: false
  }));
  const noTarget = await executeCommand("warnings", context({
    repliedParticipant: null,
    mentionedJids: []
  }));
  assert.match(privateChat, /sèlman nan gwoup/);
  assert.match(noTarget, /Tag yon manm/);
});

test("warning commands enforce admin permission", async () => {
  const result = await executeCommand("warn", context({ isAdmin: false }));
  assert.match(result, /Se sèlman admin/);
});

test("warning records persist in the configured data directory", async () => {
  const isolatedGroup = "persistence-check@g.us";
  await executeCommand("warn", context({ chatId: isolatedGroup }));
  const file = path.join(dataDir, "warnings.json");
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(saved[isolatedGroup][target], 1);
});


test("mute and unmute apply the correct WhatsApp group settings", async () => {
  const updates = [];
  const ctx = context({
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: "admin" }]
      }),
      groupSettingUpdate: async (chatId, setting) => updates.push([chatId, setting])
    }
  });
  const muted = await executeCommand("mute", ctx);
  const unmuted = await executeCommand("unmute", ctx);
  assert.match(muted, /admin-only/);
  assert.match(unmuted, /Tout manm kapab pale/);
  assert.deepEqual(updates, [
    ["group-one@g.us", "announcement"],
    ["group-one@g.us", "not_announcement"]
  ]);
});

test("mute refuses to change group settings when the bot is not an admin", async () => {
  const ctx = context({
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: null }]
      }),
      groupSettingUpdate: async () => {
        throw new Error("Must not update settings without bot admin");
      }
    }
  });
  await assert.rejects(
    executeCommand("mute", ctx),
    /NOVARA dwe admin gwoup la/
  );
});


test("resetlink revokes the invite link only after bot admin verification", async () => {
  const calls = [];
  const ctx = context({
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: "admin" }]
      }),
      groupRevokeInvite: async chatId => {
        calls.push(chatId);
        return "newInviteCode";
      }
    }
  });
  const result = await executeCommand("resetlink", ctx);
  assert.match(result, /https:\/\/chat\.whatsapp\.com\/newInviteCode/);
  assert.deepEqual(calls, ["group-one@g.us"]);
});

test("resetlink refuses to revoke the invite link when bot is not an admin", async () => {
  const ctx = context({
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: null }]
      }),
      groupRevokeInvite: async () => {
        throw new Error("Must not revoke invite without bot admin");
      }
    }
  });
  await assert.rejects(executeCommand("resetlink", ctx), /NOVARA dwe admin gwoup la/);
});

test("groupstatus reports group details after bot admin verification", async () => {
  const ctx = context({
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        subject: "NOVARA Test Group",
        desc: "Test description",
        participants: [
          { id: "bot@s.whatsapp.net", admin: "admin" },
          { id: target, admin: null }
        ]
      })
    }
  });
  const result = await executeCommand("groupstatus", ctx);
  assert.match(result, /NOVARA Test Group/);
  assert.match(result, /Manm: 2/);
  assert.match(result, /Test description/);
});


test("antibot reports its default state and toggles per group", async () => {
  const { getAntibotConfig } = require("./antibot");
  const chatId = "antibot-command-check@g.us";
  const ctx = context({ chatId, args: [] });
  const initial = await executeCommand("antibot", ctx);
  assert.match(initial, /antibot: OFF/i);
  const enabled = await executeCommand("antibot", context({ chatId, args: ["on"] }));
  assert.match(enabled, /aktive/i);
  assert.equal(getAntibotConfig(chatId).enabled, true);
  const status = await executeCommand("antibot", context({ chatId, args: ["status"] }));
  assert.match(status, /antibot: ON/i);
  const disabled = await executeCommand("antibot", context({ chatId, args: ["off"] }));
  assert.match(disabled, /dezaktive/i);
  assert.equal(getAntibotConfig(chatId).enabled, false);
});

test("antibot rejects invalid actions, private chats, and non-admin users", async () => {
  const invalid = await executeCommand("antibot", context({ args: ["maybe"] }));
  const privateChat = await executeCommand("antibot", context({
    chatId: "111@s.whatsapp.net", isGroup: false, args: ["on"]
  }));
  const nonAdmin = await executeCommand("antibot", context({ isAdmin: false, args: ["on"] }));
  assert.match(invalid, /Itilizasyon/);
  assert.match(privateChat, /sèlman nan gwoup/);
  assert.match(nonAdmin, /Se sèlman admin/);
});


test("antitag reports its default state and toggles independently per group", async () => {
  const { getAntitagConfig } = require("./antitag");
  const firstGroup = "antitag-command-one@g.us";
  const secondGroup = "antitag-command-two@g.us";
  const initial = await executeCommand("antitag", context({ chatId:firstGroup, args:[] }));
  assert.match(initial, /anti-tag: OFF/i);
  const enabled = await executeCommand("antitag", context({ chatId:firstGroup, args:["on"], sock:{
    user:{ id:"bot@s.whatsapp.net" },
    groupMetadata:async () => ({ participants:[{ id:"bot@s.whatsapp.net", admin:"admin" }] })
  }}));
  assert.match(enabled, /aktive/i);
  assert.equal(getAntitagConfig(firstGroup).enabled, true);
  assert.equal(getAntitagConfig(secondGroup).enabled, false);
  const status = await executeCommand("antitag", context({ chatId:firstGroup, args:["status"] }));
  assert.match(status, /anti-tag: ON/i);
  const disabled = await executeCommand("antitag", context({ chatId:firstGroup, args:["off"] }));
  assert.match(disabled, /dezaktive/i);
  assert.equal(getAntitagConfig(firstGroup).enabled, false);
});

test("antitag validates actions, rejects private chats, and requires admin permission", async () => {
  const invalid = await executeCommand("antitag", context({ args:["maybe"] }));
  const privateChat = await executeCommand("antitag", context({
    chatId:"111@s.whatsapp.net", isGroup:false, args:["on"]
  }));
  const nonAdmin = await executeCommand("antitag", context({ isAdmin:false, args:["on"] }));
  assert.match(invalid, /Itilizasyon/);
  assert.match(privateChat, /sèlman nan gwoup/);
  assert.match(nonAdmin, /Se sèlman admin/);
});

test("antitag will not enable protection unless the bot is a group admin", async () => {
  const result = await executeCommand("antitag", context({
    chatId:"antitag-no-bot-admin@g.us",
    args:["on"],
    sock:{
      user:{ id:"bot@s.whatsapp.net" },
      groupMetadata:async () => ({ participants:[{ id:"bot@s.whatsapp.net", admin:null }] })
    }
  }));
  assert.match(result, /Mete NOVARA kòm admin gwoup la/);
});


test("antilink reports its default state and toggles independently per group", async () => {
  const { getAntilinkConfig } = require("./antilink");
  const firstGroup = "antilink-command-one@g.us";
  const secondGroup = "antilink-command-two@g.us";
  const initial = await executeCommand("antilink", context({ chatId: firstGroup, args: [] }));
  assert.match(initial, /Pwoteksyon lyen: OFF/i);
  const enabled = await executeCommand("antilink", context({
    chatId: firstGroup,
    args: ["on"],
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: "admin" }]
      })
    }
  }));
  assert.match(enabled, /Pwoteksyon lyen aktive/i);
  assert.equal(getAntilinkConfig(firstGroup).enabled, true);
  assert.equal(getAntilinkConfig(secondGroup).enabled, false);
  const status = await executeCommand("antilink", context({ chatId: firstGroup, args: ["get"] }));
  assert.match(status, /Pwoteksyon lyen: ON/i);
  const disabled = await executeCommand("antilink", context({
    chatId: firstGroup,
    args: ["off"],
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: "admin" }]
      })
    }
  }));
  assert.match(disabled, /dezaktive/i);
  assert.equal(getAntilinkConfig(firstGroup).enabled, false);
});

test("antilink validates actions, rejects private chats, and enforces admin permission", async () => {
  const invalid = await executeCommand("antilink", context({ args: ["maybe"] }));
  const privateChat = await executeCommand("antilink", context({
    chatId: "111@s.whatsapp.net", isGroup: false, args: ["on"]
  }));
  const nonAdmin = await executeCommand("antilink", context({ isAdmin: false, args: ["on"] }));
  assert.match(invalid, /Itilizasyon/);
  assert.match(privateChat, /sèlman nan gwoup/);
  assert.match(nonAdmin, /Se sèlman admin/);
});

test("antilink will not enable protection unless the bot is a group admin", async () => {
  const result = await executeCommand("antilink", context({
    chatId: "antilink-no-bot-admin@g.us",
    args: ["on"],
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: null }]
      })
    }
  }));
  assert.match(result, /Mete NOVARA kòm admin gwoup la anvan/);
});


test("antibadword manages words, normalizes phrases, and isolates groups", async () => {
  const { getBadwordConfig } = require("./antibadword");
  const firstGroup = "antibadword-command-one@g.us";
  const secondGroup = "antibadword-command-two@g.us";
  const initial = await executeCommand("antibadword", context({ chatId:firstGroup, args:["list"] }));
  assert.match(initial, /Pwoteksyon move mo: OFF/);
  assert.match(initial, /Pa gen mo ajoute/);
  const added = await executeCommand("antibadword", context({ chatId:firstGroup, args:["add", "Move", "Mo"] }));
  assert.match(added, /ajoute/);
  assert.deepEqual(getBadwordConfig(firstGroup).words, ["move mo"]);
  assert.deepEqual(getBadwordConfig(secondGroup).words, []);
  const listed = await executeCommand("badword", context({ chatId:firstGroup, args:["get"] }));
  assert.match(listed, /move mo/);
  const removed = await executeCommand("antibadword", context({ chatId:firstGroup, args:["remove", "MOVE MO"] }));
  assert.match(removed, /retire/);
  assert.deepEqual(getBadwordConfig(firstGroup).words, []);
});

test("antibadword toggles only after bot admin check and enforces user admin permission", async () => {
  const { getBadwordConfig } = require("./antibadword");
  const chatId = "antibadword-toggle@g.us";
  const socket = {
    user: { id:"bot@s.whatsapp.net" },
    groupMetadata: async () => ({ participants:[{ id:"bot@s.whatsapp.net", admin:"admin" }] })
  };
  const enabled = await executeCommand("antibadword", context({ chatId, args:["on"], sock:socket }));
  assert.match(enabled, /aktive/);
  assert.equal(getBadwordConfig(chatId).enabled, true);
  const disabled = await executeCommand("antibadword", context({ chatId, args:["off"], sock:socket }));
  assert.match(disabled, /dezaktive/);
  assert.equal(getBadwordConfig(chatId).enabled, false);
  const nonAdmin = await executeCommand("antibadword", context({ chatId, isAdmin:false, args:["on"], sock:socket }));
  assert.match(nonAdmin, /Se sèlman admin/);
});

test("antibadword rejects private chats, invalid actions, and missing words", async () => {
  const invalid = await executeCommand("antibadword", context({ args:["maybe"] }));
  const privateChat = await executeCommand("antibadword", context({
    chatId:"111@s.whatsapp.net", isGroup:false, args:["on"]
  }));
  const missingWord = await executeCommand("antibadword", context({ args:["add"] }));
  assert.match(invalid, /Itilizasyon/);
  assert.match(privateChat, /sèlman nan gwoup/);
  assert.match(missingWord, /Bay mo a/);
});


test("kick, promote, and demote apply the expected WhatsApp member actions", async () => {
  const calls = [];
  const ctx = context({
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [
          { id: "bot@s.whatsapp.net", admin: "admin" },
          { id: target, admin: null }
        ]
      }),
      groupParticipantsUpdate: async (chatId, ids, action) => {
        calls.push({ chatId, ids, action });
        return ids.map(jid => ({ jid, status: "200" }));
      }
    }
  });

  await executeCommand("kick", ctx);
  await executeCommand("promote", ctx);
  await executeCommand("demote", ctx);

  assert.deepEqual(calls, [
    { chatId: "group-one@g.us", ids: [target], action: "remove" },
    { chatId: "group-one@g.us", ids: [target], action: "promote" },
    { chatId: "group-one@g.us", ids: [target], action: "demote" }
  ]);
});

test("kick, promote, and demote do not change members when bot is not a group admin", async () => {
  const ctx = context({
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: null }, { id: target, admin: null }]
      }),
      groupParticipantsUpdate: async () => {
        throw new Error("Must not change members without bot admin");
      }
    }
  });

  for (const command of ["kick", "promote", "demote"]) {
    await assert.rejects(executeCommand(command, ctx), /NOVARA dwe admin gwoup la/);
  }
});


test("tagall mentions WhatsApp group members after bot admin verification", async () => {
  const sent = [];
  const members = [
    { id: "bot@s.whatsapp.net", admin: "admin" },
    { id: target, admin: null },
    { id: "222:3@s.whatsapp.net", admin: null }
  ];
  const ctx = context({
    text: "Anons",
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({ participants: members }),
      sendMessage: async (chatId, payload) => sent.push({ chatId, payload })
    }
  });
  const result = await executeCommand("tagall", ctx);
  assert.equal(result, null);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].chatId, "group-one@g.us");
  assert.deepEqual(sent[0].payload.mentions, members.map(member => member.id));
  assert.match(sent[0].payload.text, /Anons/);
});

test("tagall caps WhatsApp mentions at 100 members", async () => {
  let sentPayload;
  const members = Array.from({ length: 125 }, (_, index) => ({
    id: `${index + 1}@s.whatsapp.net`,
    admin: index === 0 ? "admin" : null
  }));
  const ctx = context({
    sock: {
      user: { id: "1@s.whatsapp.net" },
      groupMetadata: async () => ({ participants: members }),
      sendMessage: async (_chatId, payload) => { sentPayload = payload; }
    }
  });
  await executeCommand("tagall", ctx);
  assert.equal(sentPayload.mentions.length, 100);
});

test("tagall refuses to send mentions when bot is not a group admin", async () => {
  const ctx = context({
    sock: {
      user: { id: "bot@s.whatsapp.net" },
      groupMetadata: async () => ({
        participants: [{ id: "bot@s.whatsapp.net", admin: null }, { id: target, admin: null }]
      }),
      sendMessage: async () => {
        throw new Error("Must not send group mentions without bot admin");
      }
    }
  });
  await assert.rejects(executeCommand("tagall", ctx), /NOVARA dwe admin gwoup la/);
});


test("tagall formats Discord mentions and excludes bot accounts", async () => {
  const members = new Map([
    ["bot", { id: "bot", user: { id: "bot", bot: true } }],
    ["user-one", { id: "user-one", user: { id: "user-one", bot: false } }],
    ["user-two", { id: "user-two", user: { id: "user-two", bot: false } }]
  ]);
  const ctx = context({
    platform: "discord",
    guild: { members: { fetch: async () => members } },
    text: "Anons"
  });
  const result = await executeCommand("tagall", ctx);
  assert.match(result, /Anons/);
  assert.match(result, /<@user-one>/);
  assert.match(result, /<@user-two>/);
  assert.doesNotMatch(result, /<@bot>/);
});

test("mention alias caps Discord tagall output at 50 non-bot members", async () => {
  const members = new Map(Array.from({ length: 75 }, (_, index) => {
    const id = `member-${index + 1}`;
    return [id, { id, user: { id, bot: false } }];
  }));
  members.set("bot", { id: "bot", user: { id: "bot", bot: true } });
  const ctx = context({
    platform: "discord",
    guild: { members: { fetch: async () => members } }
  });
  const result = await executeCommand("mention", ctx);
  assert.equal((result.match(/<@member-/g) || []).length, 50);
  assert.doesNotMatch(result, /<@bot>/);
});

test("Discord tagall requires a server context", async () => {
  const result = await executeCommand("tagall", context({
    platform: "discord",
    guild: null
  }));
  assert.match(result, /bezwen yon sèvè/);
});


test("Discord kick removes a mentioned member only with KickMembers permission", async () => {
  const kicked = [];
  const member = {
    user: { tag: "member#1234" },
    kick: async reason => kicked.push(reason)
  };
  const ctx = context({
    platform: "discord",
    mentionedJids: ["discord-member"],
    guild: {
      members: {
        me: { permissions: { has: permission => permission === "KickMembers" } },
        fetch: async id => id === "discord-member" ? member : null
      }
    }
  });
  const result = await executeCommand("kick", ctx);
  assert.match(result, /member#1234/);
  assert.deepEqual(kicked, ["NOVARA moderation command"]);
});

test("Discord kick refuses to act without KickMembers permission", async () => {
  let kicked = false;
  const ctx = context({
    platform: "discord",
    mentionedJids: ["discord-member"],
    guild: {
      members: {
        me: { permissions: { has: () => false } },
        fetch: async () => ({ kick: async () => { kicked = true; } })
      }
    }
  });
  await assert.rejects(executeCommand("kick", ctx), /pèmisyon Discord ki nesesè/);
  assert.equal(kicked, false);
});

test("Discord kick requires a server and a target member", async () => {
  const noServer = await executeCommand("kick", context({
    platform: "discord", guild: null, mentionedJids: ["discord-member"]
  }));
  const noTarget = await executeCommand("kick", context({
    platform: "discord",
    mentionedJids: [],
    repliedParticipant: null,
    guild: { members: { me: { permissions: { has: () => true } }, fetch: async () => null } }
  }));
  assert.match(noServer, /bezwen yon sèvè/);
  assert.match(noTarget, /Mete tag moun nan/);
});


test("Discord warn and warnings track a mentioned member within the server", async () => {
  const guild = { id: "discord-guild-one" };
  const targetId = "discord-member-42";
  const warned = await executeCommand("warn", context({
    platform: "discord",
    isGroup: true,
    guild,
    mentionedJids: [targetId],
    repliedParticipant: null
  }));
  const count = await executeCommand("warnings", context({
    platform: "discord",
    isGroup: true,
    guild,
    mentionedJids: [targetId],
    repliedParticipant: null
  }));
  assert.match(warned, /1\/3/);
  assert.match(count, /1 avètisman/);
});

test("Discord warnings are isolated by server and require a target", async () => {
  const targetId = "discord-member-isolated";
  await executeCommand("warn", context({
    platform: "discord",
    isGroup: true,
    chatId: "channel-alpha",
    guild: { id: "discord-guild-alpha" },
    mentionedJids: [targetId]
  }));
  const otherServer = await executeCommand("warnings", context({
    platform: "discord",
    isGroup: true,
    chatId: "channel-beta",
    guild: { id: "discord-guild-beta" },
    mentionedJids: [targetId]
  }));
  const noTarget = await executeCommand("warn", context({
    platform: "discord",
    isGroup: true,
    guild: { id: "discord-guild-alpha" },
    mentionedJids: [],
    repliedParticipant: null
  }));
  assert.match(otherServer, /0 avètisman/);
  assert.match(noTarget, /Tag yon manm/);
});


test("Discord promote and demote clearly reject WhatsApp-only role actions", async () => {
  let changed = false;
  const member = {
    user: { tag: "member#5678" },
    roles: { add: async () => { changed = true; }, remove: async () => { changed = true; } },
    kick: async () => { changed = true; }
  };
  const ctx = context({
    platform: "discord",
    mentionedJids: ["discord-member"],
    guild: {
      members: {
        me: { permissions: { has: permission => permission === "ManageRoles" } },
        fetch: async () => member
      }
    }
  });

  const promoted = await executeCommand("promote", ctx);
  const demoted = await executeCommand("demote", ctx);
  assert.match(promoted, /pa aplikab dirèkteman nan Discord/i);
  assert.match(demoted, /pa aplikab dirèkteman nan Discord/i);
  assert.equal(changed, false);
});

test("Discord promote and demote refuse to proceed without ManageRoles permission", async () => {
  let fetched = false;
  const ctx = context({
    platform: "discord",
    mentionedJids: ["discord-member"],
    guild: {
      members: {
        me: { permissions: { has: () => false } },
        fetch: async () => { fetched = true; return null; }
      }
    }
  });

  for (const command of ["promote", "demote"]) {
    await assert.rejects(
      executeCommand(command, ctx),
      /pèmisyon Discord ki nesesè/
    );
  }
  assert.equal(fetched, false);
});
