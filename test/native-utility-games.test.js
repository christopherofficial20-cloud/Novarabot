"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {registerGameCommands}=require("../src/features/games/commands");
const {registerUtilityCommands}=require("../src/features/utility/commands");
const {registerNovaraCommands}=require("../src/features/novara/commands");
const {getCommands,executeCommand}=require("../src/core/command-registry");
registerNovaraCommands(); registerUtilityCommands(); registerGameCommands();

test("registers the new utility and game commands",()=>{
 const names=new Set(getCommands().map(c=>c.name));
 for(const name of ["ai","chatbot","weather","anime","translate","trivia","hangman","tictactoe"]) assert.ok(names.has(name),"missing "+name);
});
test("AI command reports missing provider configuration safely",async()=>{
 const old={enabled:process.env.FEATURE_AI,url:process.env.AI_API_URL,key:process.env.AI_API_KEY,model:process.env.AI_MODEL};
 process.env.FEATURE_AI="true"; delete process.env.AI_API_URL; delete process.env.AI_API_KEY; delete process.env.AI_MODEL;
 await assert.rejects(()=>executeCommand("ai",{platform:"whatsapp",text:"hello"}),/AI poko konfigire/);
 if(old.enabled===undefined) delete process.env.FEATURE_AI; else process.env.FEATURE_AI=old.enabled;
 if(old.url===undefined) delete process.env.AI_API_URL; else process.env.AI_API_URL=old.url;
 if(old.key===undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY=old.key;
 if(old.model===undefined) delete process.env.AI_MODEL; else process.env.AI_MODEL=old.model;
});
test("game commands accept no-argument start requests",async()=>{
 const hang=await executeCommand("hangman",{platform:"whatsapp",chatId:"test-game"});
 assert.match(hang,/HANGMAN|Ou genyen|Ou pèdi/);
 const tic=await executeCommand("tictactoe",{platform:"whatsapp",chatId:"test-ttt"});
 assert.match(tic,/Tic-Tac-Toe/);
});
test("utility commands validate required arguments before network requests",async()=>{
 assert.match(await executeCommand("weather",{platform:"whatsapp",args:[]}),/Itilizasyon/);
 assert.match(await executeCommand("anime",{platform:"whatsapp",args:[]}),/Itilizasyon/);
 assert.match(await executeCommand("translate",{platform:"whatsapp",args:[]}),/Itilizasyon/);
});
