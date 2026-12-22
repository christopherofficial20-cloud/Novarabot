"use strict";
const { registerCommand } = require("../../core/command-registry");
const pick = items => items[Math.floor(Math.random() * items.length)];

function registerCommunityCommands() {
  registerCommand({ name:"truth", description:"Get a friendly truth question.", execute:() => pick([
    "Ki pi gwo rèv ou ta renmen reyalize?",
    "Ki bagay ou ta renmen aprann ane sa a?",
    "Ki moman ki fè w souri dènyèman?",
    "Ki kalite ou plis apresye lakay yon zanmi?"
  ])});
  registerCommand({ name:"dare", description:"Get a harmless dare.", execute:() => pick([
    "Voye yon mesaj rekonesans bay yon moun ou apresye.",
    "Pale pandan 30 segonn san itilize mo 'e'.",
    "Fè yon moun ri ak yon blag.",
    "Chante yon ti pati nan yon chante ou renmen."
  ])});
  registerCommand({ name:"joke", description:"Tell a clean joke.", execute:() => pick([
    "Poukisa òdinatè a te ale kay doktè? Paske li te gen yon viris!",
    "Ki sa yon liv di lòt liv? N ap pale pita, mwen gen anpil paj pou m vire.",
    "Poukisa telefòn nan te dòmi bonè? Paske batri li te fatige."
  ])});
  registerCommand({ name:"fact", description:"Share a short general fact.", execute:() => pick([
    "Octopus gen twa kè.",
    "Siwo myèl ka konsève pandan anpil tan lè li byen estoke.",
    "Limyè Solèy pran anviwon 8 minit ak 20 segonn pou rive sou Latè."
  ])});
  registerCommand({ name:"quote", description:"Share an inspirational quote.", execute:() => pick([
    "Ti pa chak jou ka mennen w lwen.",
    "Disiplin fè sa motivasyon pa toujou kapab fè.",
    "Pa konpare kòmansman ou ak mitan chemen yon lòt moun."
  ])});
  registerCommand({ name:"compliment", description:"Send a kind compliment.", execute:() => pick([
    "Ou gen kapasite pou pote bon enèji kote ou pase.",
    "Efò ou fè yo gen valè, menm lè pèsonn pa wè yo.",
    "Prezans ou ka fè jounen yon moun vin pi bèl."
  ])});
  registerCommand({ name:"insult", description:"A harmless playful roast.", execute:() => pick([
    "Ou tèlman pran tan pou reponn, menm kalandriye a mande w si w anfòm.",
    "Ou pa pèdi fil la; ou jis voye l an vakans.",
    "Plan ou yo gen plis sezon pase yon seri Netflix."
  ])});
  registerCommand({ name:"eightball", aliases:["8ball"], description:"Ask the magic 8-ball a yes/no question.", execute:ctx => {
    if (!ctx.text) return "Poze yon kesyon wi/non. Egzanp: .eightball Èske m ap reyisi?";
    return pick(["Wi, san dout.","Sa sanble posib.","Petèt — kontinye travay.","Pa konte sou sa.","Eseye mande ankò pita."]);
  }});
  registerCommand({ name:"flirt", description:"Send a light, respectful flirt line.", execute:() => pick([
    "Si souri te gen adrès, mwen t ap deja konnen chemen an.",
    "Ou fè yon ti mesaj senp tounen pi bon pati jounen an.",
    "Mwen pa bezwen filtè; bon enèji ou deja klere."
  ])});
  registerCommand({ name:"goodnight", description:"Send a good-night message.", execute:() => "Bòn nwit 🌙 Repoze w byen, epi leve ak nouvo fòs demen."});
  registerCommand({ name:"roseday", description:"Send a romantic rose-day greeting.", execute:() => "Bòn Rose Day 🌹 Se pou jounen w plen afeksyon, respè ak bèl souri."});
  registerCommand({ name:"shayari", description:"Share a short original couplet.", execute:() => "Nan silans lannuit, espwa toujou klere;\nChak ti pa ak kouraj fè demen vin pi bèl."});
  registerCommand({ name:"stupid", description:"A silly one-liner.", execute:() => pick([
    "Mwen pa parese; mwen nan mòd ekonomize enèji.",
    "Plan mwen te pafè… jiskaske reyalite te konekte.",
    "Mwen pa an reta, mwen jis sou lè pa m."
  ])});
  registerCommand({ name:"wasted", description:"A playful meme-style reaction.", execute:() => "💥 WASTED! Eseye ankò — NOVARA kwè nan dezyèm chans."});
  registerCommand({ name:"goodbye", description:"Send a friendly goodbye.", execute:() => "N a wè pita! 👋 Pran swen tèt ou, epi retounen nenpòt lè."});
  registerCommand({ name:"owner", description:"Show the configured bot owner contact.", execute:() => {
    const owner = process.env.BOT_OWNER_NAME || "NOVARA Team";
    const contact = process.env.BOT_OWNER_CONTACT;
    return "👑 Pwopriyetè: " + owner + (contact ? "\\nKontak: " + contact : "\\nKontak administratè a poko konfigire.");
  }});
  registerCommand({ name:"character", description:"Get a playful personality score.", execute:() => {
    const score = Math.floor(Math.random() * 101);
    const label = score > 80 ? "Enèji prensipal!" : score > 55 ? "Bon karaktè!" : score > 30 ? "Misterye!" : "Ou gen sipriz!";
    return "🎭 Nòt karaktè ou: " + score + "/100\\n" + label;
  }});
  registerCommand({ name:"simp", description:"A light-hearted, harmless simp meter.", execute:() => {
    const score = Math.floor(Math.random() * 101);
    return "💗 Simp meter: " + score + "%\\nSe yon jwèt sèlman — pa pran nòt la oserye.";
  }});
  registerCommand({ name:"ship", description:"Calculate a playful compatibility score for two mentioned people.", execute:ctx => {
    const names = ctx.mentionedJids || [];
    if (names.length < 2) return "Tag de moun pou .ship @moun1 @moun2.";
    const score = Math.floor(Math.random() * 101);
    return "💞 NOVARA Match: " + score + "%\\nSa se yon rezilta amizman sèlman.";
  }});
}
module.exports = { registerCommunityCommands };
