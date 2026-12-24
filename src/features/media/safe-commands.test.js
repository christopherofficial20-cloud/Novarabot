"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { quotedStickerSource, convertSticker, clearOwnReply, registerUnavailableMediaCommands, registerSafeUtilityMediaCommands, registerSafeAdminMediaCommands, registerSafeStreamingCommands, registerSafeNextMediaCommands, safeUpdateStatus, sendSafeVideo } = require("./safe-commands");

function context(message = { message:{ extendedTextMessage:{ contextInfo:{
  stanzaId:"quoted-1", participant:"user@s.whatsapp.net",
  quotedMessage:{ stickerMessage:{ fileLength:100, mimetype:"image/webp" } }
}}}}) {
  const sent=[];
  return {
    chatId:"chat@s.whatsapp.net", message,
    sock:{ sendMessage:async (...args)=>{sent.push(args);return {key:{id:"bot-reply",remoteJid:"chat@s.whatsapp.net"}};} },
    sent
  };
}
function fakeSharp(buffer, options) {
  const api={
    metadata:async()=>({width:512,height:256}),
    rotate(){return api;},
    extract(opts){api.crop=opts;return api;},
    png(){return api;},
    toBuffer:async()=>Buffer.from("png-output")
  };
  return api;
}

test("quotedStickerSource requires an explicitly replied sticker",()=>{
  assert.equal(quotedStickerSource(context()).key.id,"quoted-1");
  assert.equal(quotedStickerSource({message:{message:{conversation:"hello"}}}),null);
});

test("simage converts a quoted sticker and sends PNG",async()=>{
  const ctx=context();
  const result=await convertSticker(ctx,{download:async()=>Buffer.from("webp"),sharpFactory:fakeSharp});
  assert.equal(result,null);
  assert.equal(ctx.sent.length,1);
  assert.equal(ctx.sent[0][1].image.toString(),"png-output");
});

test("stickercrop crops the center square",async()=>{
  const ctx=context();
  const result=await convertSticker(ctx,{crop:true,download:async()=>Buffer.from("webp"),sharpFactory:fakeSharp});
  assert.equal(result,null);
  assert.equal(ctx.sent.length,1);
});

test("rejects oversized declared sticker without downloading",async()=>{
  const ctx=context();
  ctx.message.message.extendedTextMessage.contextInfo.quotedMessage.stickerMessage.fileLength=9*1024*1024;
  let downloaded=false;
  const result=await convertSticker(ctx,{download:async()=>{downloaded=true;return Buffer.from("x");},sharpFactory:fakeSharp});
  assert.match(result,/8 MB/);
  assert.equal(downloaded,false);
});

test("clear deletes only the bot's own confirmation message",async()=>{
  const ctx=context();
  await clearOwnReply(ctx);
  assert.equal(ctx.sent.length,2);
  assert.deepEqual(ctx.sent[1][1],{delete:{id:"bot-reply",remoteJid:"chat@s.whatsapp.net"}});
});


test("remini and removebg fail closed without calling legacy providers",async()=>{
  const registered=[];
  registerUnavailableMediaCommands(command=>registered.push(command));
  assert.deepEqual(registered.map(command=>command.name),["remini","removebg"]);
  for (const command of registered) {
    const result=await command.execute(context());
    assert.match(result,/poko disponib/);
    assert.match(result,/founisè imaj verifye/);
  }
});

test("simage is registered as a WhatsApp sticker-to-PNG command", () => {
  const registered = [];
  registerSafeUtilityMediaCommands(command => registered.push(command));
  const simage = registered.find(command => command.name === "simage");
  assert.ok(simage);
  assert.match(simage.description, /PNG/);
});

test("simage rejects oversized converted output", async () => {
  const ctx = context();
  const tooLarge = () => ({ rotate(){return this;}, png(){return this;}, toBuffer:async()=>Buffer.alloc(8*1024*1024+1) });
  const result = await convertSticker(ctx, { download:async()=>Buffer.from("webp"), sharpFactory:tooLarge });
  assert.match(result, /depase limit 8 MB/);
  assert.equal(ctx.sent.length, 0);
});

test("clearsession, cleartmp, imagine and misc are registered safely", async () => {
  const registered = [];
  registerSafeAdminMediaCommands(command => registered.push(command));
  assert.deepEqual(registered.map(command => command.name), ["clearsession", "cleartmp", "imagine", "misc", "update"]);
  const [clearSession, clearTmp, imagine, misc, update] = registered;
  assert.equal(clearSession.permission, "owner");
  assert.equal(clearTmp.permission, "owner");
  assert.match(await clearSession.execute(context()), /pa gen dwa efase/);
  assert.match(await clearTmp.execute(context()), /Pa gen fichye oswa done ki efase/);
  assert.match(await imagine.execute(context()), /founisè imaj verifye/);
  assert.match(await misc.execute(context()), /Èd NOVARA/);
  assert.equal(update.permission, "owner");
  assert.match(await update.execute(context()), /Sant enfòmasyon NOVARA/);
  assert.match(await update.execute(context()), /pa modifye NOVARA/);
  assert.match(await update.execute({ args:["technology"] }), /AI, aplikasyon mobil/);
  const fakeNewsFetch = async input => {
    const host = new URL(input).hostname;
    return { ok:true, status:200, headers:{ get:()=>null }, text:async()=>'<rss><channel><item><title>Haiti breaking update</title><link>https://' + host + '/article</link><description>Latest public report</description></item></channel></rss>' };
  };
  assert.match(await update.execute({ args:["news"], fetchImpl:fakeNewsFetch }), /NOVARA NEWS/);
  assert.match(await update.execute({ args:["news"], fetchImpl:fakeNewsFetch }), /Haiti breaking update/);
  assert.match(await update.execute({ args:["tutorial", "GitHub Actions"] }), /Bay yon sijè/);
  assert.match(await update.execute({ args:["sources"] }), /Radio Télé Tout Moun/);
  assert.match(await update.execute({ args:["unknown-topic"], fetchImpl:fakeNewsFetch }), /Mwen pa jwenn atik/);
});

test("pair, sora and spotify are registered with safe provider behavior", async () => {
  const registered = [];
  registerSafeStreamingCommands(command => registered.push(command));
  assert.deepEqual(registered.map(command => command.name), ["pair", "sora", "spotify"]);
  const [pair, sora, spotify] = registered;
  assert.equal(pair.permission, "owner");
  assert.match(await pair.execute(context()), /dashboard prive NOVARA/);
  assert.match(await sora.execute(context()), /founisè videyo Sora verifye/);
  assert.match(await spotify.execute(context()), /entegrasyon Spotify verifye/);
});

test("song remains an alias of the existing safe Deezer preview command", () => {
  const { registerPlayCommand } = require("./play");
  const registered = [];
  registerPlayCommand(command => registered.push(command));
  assert.equal(registered.length, 1);
  assert.ok(registered[0].aliases.includes("song"));
  assert.match(registered[0].description, /preview ofisyèl 30 segonn Deezer/);
});


test("ss, stickertelegram, sudo and tts are registered with fail-closed behavior", async () => {
  const registered = [];
  registerSafeNextMediaCommands(command => registered.push(command));
  assert.deepEqual(registered.map(command => command.name), ["ss", "stickertelegram", "sudo", "tts", "twitter", "video"]);
  const [ss, telegram, sudo, tts, twitter] = registered;
  assert.deepEqual(ss.aliases, ["ssweb", "screenshot"]);
  assert.deepEqual(telegram.aliases, ["tg"]);
  assert.equal(sudo.permission, "owner");
  assert.match(await ss.execute({ args:["https://example.com"] }), /poko disponib/);
  assert.match(await telegram.execute(context()), /token sekirize/);
  assert.match(await sudo.execute({ isOwner:true }), /mòd sekirite/);
  assert.match(await sudo.execute({ isOwner:false }), /Se sèlman owner/);
  assert.match(await tts.execute({ args:["hello"] }), /founisè TTS verifye/);
  assert.match(await tts.execute({ args:["x".repeat(501)] }), /500 karaktè/);
  assert.match(await twitter.execute({ args:["https://x.com/example/status/123"] }), /founisè telechajman X verifye/);
  assert.match(await twitter.execute({ args:["http://x.com/example"] }), /lyen piblik/);
  assert.match(await twitter.execute({ args:["https://evil.example/"] }), /lyen piblik/);
});


test("video routes only supported public platforms and rejects unsupported or unsafe URLs", async () => {
  const ctx = context();
  ctx.args = [];
  assert.match(await sendSafeVideo(ctx), /TikTok, Instagram ak Facebook/);
  ctx.args = ["http://tiktok.com/@x/video/1"];
  assert.match(await sendSafeVideo(ctx), /HTTPS/);
  ctx.args = ["https://youtube.com/watch?v=abc"];
  assert.match(await sendSafeVideo(ctx), /YouTube\/X ak lòt sit yo pa aktive/);
  ctx.args = ["https://evil.example/video"];
  assert.match(await sendSafeVideo(ctx), /YouTube\/X ak lòt sit yo pa aktive/);
});

test("video command is registered once in the safe media command group", () => {
  const registered = [];
  registerSafeNextMediaCommands(command => registered.push(command));
  const video = registered.find(command => command.name === "video");
  assert.ok(video);
  assert.equal(registered.filter(command => command.name === "video").length, 1);
  assert.match(video.description, /TikTok, Instagram oswa Facebook/);
});
