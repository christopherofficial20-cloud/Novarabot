"use strict";
const { registerCommand } = require("../../core/command-registry");
const hangmanGames = new Map();
const ticGames = new Map();
const triviaGames = new Map();
const triviaQuestions = [
 {q:"Ki planèt ki pi pre Solèy la?",a:["mèki","mercury"]},
 {q:"Konbyen kontinan ki genyen sou Latè?",a:["7","sèt"]},
 {q:"Ki oseyan ki pi gwo a?",a:["pasifik","pacific"]},
 {q:"Ki gaz plant yo absòbe pou fotosentèz?",a:["co2","gaz kabonik","diyoksid kabòn"]},
 {q:"Ki lang ki pi pale kòm lang natif natal nan mond lan?",a:["chinwa mandaren","mandaren","mandarin"]},
 {q:"Konbyen bò yon egzagòn genyen?",a:["6","sis"]},
 {q:"Ki ògàn ki ponpe san nan kò moun?",a:["kè","heart"]},
 {q:"Ki peyi ki gen vil Tokyo kòm kapital?",a:["japon","japan"]}
];
const words = ["novara","kominote","teknoloji","mizik","ayiti","inovasyon","pwogramasyon"];
function key(ctx) { return String(ctx.chatId || ctx.guild?.id || ctx.senderId || "global"); }
function registerGameCommands() {
  registerCommand({ name:"trivia", aliases:["quiz"], description:"Jwe yon kesyon kilti jeneral.", execute:ctx => {
    const item = triviaQuestions[Math.floor(Math.random()*triviaQuestions.length)];
    triviaGames.set(key(ctx), item);
    return "🧠 TRIVIA: "+item.q+"\\nReponn ak .answer repons ou."; 
  }});
  registerCommand({ name:"answer", description:"Reponn yon kesyon trivia.", execute:ctx => {
    const item=triviaGames.get(key(ctx));
    if (!item) return "Pa gen kesyon aktif. Kòmanse ak .trivia."; 
    const answer=(ctx.args || []).join(" ").trim().toLowerCase();
    if (!answer) return "Itilizasyon: .answer repons_ou";
    if (item.a.includes(answer)) { triviaGames.delete(key(ctx)); return "🎉 Bon repons! Ou genyen."; }
    return "❌ Se pa bon repons lan. Eseye ankò oswa relanse .trivia."; 
  }});
  registerCommand({ name:"hangman", description:"Kòmanse oswa kontinye jwèt Hangman.", execute:ctx => {
    const args=ctx.args || [];
    const id=key(ctx); let game=hangmanGames.get(id);
    if (!game || !args[0]) { const word=words[Math.floor(Math.random()*words.length)]; game={word,guessed:new Set(),tries:6}; hangmanGames.set(id,game); }
    else { const guess=args[0].toLowerCase(); if (guess.length!==1 || !/^[a-z]$/.test(guess)) return "Antre yon sèl lèt: .hangman l"; if (game.guessed.has(guess)) return "Ou deja eseye lèt sa a."; game.guessed.add(guess); if (!game.word.includes(guess)) game.tries--; }
    const shown=[...game.word].map(c=>game.guessed.has(c) ? c : "_").join(" ");
    if (!shown.includes("_")) { hangmanGames.delete(id); return "🎉 Ou genyen! Mo a se "+game.word+"."; }
    if (game.tries<=0) { hangmanGames.delete(id); return "❌ Ou pèdi. Mo a se "+game.word+"."; }
    return "🎮 HANGMAN\n"+shown+"\nLèt eseye: "+([...game.guessed].join(", ") || "okenn")+"\nChans ki rete: "+game.tries+"\nPou jwe: .hangman lèt";
  }});
  registerCommand({ name:"tictactoe", aliases:["ttt"], description:"Jwe Tic-Tac-Toe kont NOVARA.", execute:ctx => {
    const args=ctx.args || [];
    const id=key(ctx); let game=ticGames.get(id);
    if (!args[0] || !game) { game={board:Array(9).fill(" "),turn:"X"}; ticGames.set(id,game); return "⭕ Tic-Tac-Toe kòmanse! Ou se X. Pozisyon yo:\n1 | 2 | 3\n4 | 5 | 6\n7 | 8 | 9\nJwe ak .tictactoe 5"; }
    const pos=Number(args[0])-1;
    if (!Number.isInteger(pos)||pos<0||pos>8||game.board[pos]!==" ") return "Chwazi yon pozisyon vid ant 1 ak 9.";
    game.board[pos]="X";
    const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const winner=() => lines.find(([a,b,c])=>game.board[a]!==" "&&game.board[a]===game.board[b]&&game.board[b]===game.board[c]);
    if (winner()) { ticGames.delete(id); return "🎉 Ou genyen!\n"+boardText(game.board); }
    const free=game.board.map((v,i)=>v===" "?i:-1).filter(i=>i>=0);
    if (!free.length) { ticGames.delete(id); return "Match nil!\n"+boardText(game.board); }
    const move=free[Math.floor(Math.random()*free.length)]; game.board[move]="O";
    if (winner()) { ticGames.delete(id); return "NOVARA genyen!\n"+boardText(game.board); }
    if (!game.board.includes(" ")) { ticGames.delete(id); return "Match nil!\n"+boardText(game.board); }
    return boardText(game.board)+"\nOu se X. Chwazi yon pozisyon: .tictactoe 1-9";
  }});
}
function boardText(b) { return b.slice(0,3).join(" | ")+"\n"+b.slice(3,6).join(" | ")+"\n"+b.slice(6,9).join(" | "); }
module.exports = { registerGameCommands };
