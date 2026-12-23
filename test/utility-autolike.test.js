"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "novara-autolike-"));
process.env.NOVARA_DATA_DIR = temp;
const { getAutoLikeConfig, setAutoLikeConfig, handleAutoLike, registerAutoLikeCommand } = require("../src/features/utility/autolike");
const { executeCommand } = require("../src/core/command-registry");

registerAutoLikeCommand();

test("auto-like is disabled by default and persists independent toggles", () => {
  assert.deepEqual(getAutoLikeConfig(), { status:false, message:false, emoji:"🔥", scope:"all", contacts:[] });
  setAutoLikeConfig({ status:true });
  assert.deepEqual(getAutoLikeConfig(), { status:true, message:false, emoji:"🔥", scope:"all", contacts:[] });
  setAutoLikeConfig({ message:true });
  assert.deepEqual(getAutoLikeConfig(), { status:true, message:true, emoji:"🔥", scope:"all", contacts:[] });
});

test("message auto-like reacts to incoming private messages with fire", async () => {
  setAutoLikeConfig({ message:true, status:false });
  let sent;
  const message = { key:{ remoteJid:"123@s.whatsapp.net", id:"msg-1", fromMe:false } };
  const result = await handleAutoLike({ sendMessage:async (...args) => { sent=args; } }, message);
  assert.equal(result, true);
  assert.equal(sent[0], "123@s.whatsapp.net");
  assert.equal(sent[1].react.text, "🔥");
  assert.equal(sent[1].react.key.id, "msg-1");
});

test("message auto-like skips groups and own messages", async () => {
  setAutoLikeConfig({ message:true, status:false });
  let calls=0;
  const sock={ sendMessage:async()=>{calls++;} };
  assert.equal(await handleAutoLike(sock,{key:{remoteJid:"group@g.us",id:"g1"}}),false);
  assert.equal(await handleAutoLike(sock,{key:{remoteJid:"123@s.whatsapp.net",id:"mine",fromMe:true}}),false);
  assert.equal(calls,0);
});

test("status auto-like relays a fire reaction and deduplicates repeated updates", async () => {
  setAutoLikeConfig({ status:true, message:false });
  const calls=[];
  const sock={ relayMessage:async(...args)=>{calls.push(args);} };
  const message={ key:{remoteJid:"status@broadcast",id:"status-1",participant:"123@s.whatsapp.net",fromMe:false} };
  assert.equal(await handleAutoLike(sock,message),true);
  assert.equal(await handleAutoLike(sock,message),false);
  assert.equal(calls.length,1);
  assert.equal(calls[0][1].reactionMessage.text,"🔥");
  assert.deepEqual(calls[0][2].statusJidList,["123@s.whatsapp.net"]);
});

test("autolike command is owner-only and supports all on/off", async () => {
  const denied=await executeCommand("autolike",{platform:"whatsapp",args:["all","on"],isOwner:false,message:{key:{fromMe:false}}});
  assert.match(denied,/pwopriyetè/);
  const allowed=await executeCommand("autolike",{platform:"whatsapp",args:["all","on"],isOwner:true,message:{key:{fromMe:false}}});
  assert.match(allowed,/Status: ON/);
  assert.equal(getAutoLikeConfig().status,true);
  assert.equal(getAutoLikeConfig().message,true);
});

test("selected contacts and custom allowed emojis are enforced for status reactions", async () => {
  setAutoLikeConfig({ status:true, message:false, scope:"selected", contacts:["+50937000000"], emoji:"🇭🇹" });
  const calls=[];
  const sock={ relayMessage:async(...args)=>{calls.push(args);} };
  const allowed={key:{remoteJid:"status@broadcast",id:"selected-1",participant:"50937000000@s.whatsapp.net",fromMe:false}};
  const denied={key:{remoteJid:"status@broadcast",id:"selected-2",participant:"50938000000@s.whatsapp.net",fromMe:false}};
  assert.equal(await handleAutoLike(sock,allowed),true);
  assert.equal(await handleAutoLike(sock,denied),false);
  assert.equal(calls.length,1);
  assert.equal(calls[0][1].reactionMessage.text,"🇭🇹");
});

test("all-contact scope accepts a status sender outside the selected list", async () => {
  setAutoLikeConfig({ status:true, scope:"all", contacts:["50937000000"] });
  let calls=0;
  const sock={relayMessage:async()=>{calls++;}};
  assert.equal(await handleAutoLike(sock,{key:{remoteJid:"status@broadcast",id:"all-1",participant:"50938000000@s.whatsapp.net",fromMe:false}}),true);
  assert.equal(calls,1);
});

test("autolike rejects unsupported emoji and selected scope without contacts", () => {
  assert.throws(()=>setAutoLikeConfig({emoji:"💀"}),/Emoji/);
  assert.throws(()=>setAutoLikeConfig({scope:"selected",contacts:[]}),/omwen yon nimewo/);
});
