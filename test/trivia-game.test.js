"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {registerGameCommands}=require("../src/features/games/commands");
const {executeCommand}=require("../src/core/command-registry");
registerGameCommands();
test("trivia stores and checks an answer in the same chat",async()=>{
 const ctx={platform:"whatsapp",chatId:"trivia-test",args:[]};
 const question=await executeCommand("trivia",ctx);
 assert.match(question,/TRIVIA/);
 const answer=await executeCommand("answer",{...ctx,args:["wrong"]});
 assert.match(answer,/pa bon repons/i);
});
