import type { FastifyInstance } from "fastify";

const legacyCommands = [
  "ai","alive","anime","antibadword","antibot","anticall","antidelete","antilink","antitag","attp",
  "autoread","autostatus","autotyping","ban","character","chatbot","clear","clearsession","cleartmp",
  "compliment","dare","delete","demote","eightball","emojimix","facebook","fact","flirt","gif","github",
  "goodbye","goodnight","groupinfo","groupmanage","groupstatus","hangman","help","hidetag","igs","imagine",
  "img-blur","instagram","insult","joke","kick","lyrics","meme","mention","misc","mute","news","owner","pair",
  "pies","ping","play","pmblocker","promote","quote","remini","removebg","resetlink","roseday","savestatus",
  "setpp","settings","shayari","ship","simage","simp","song","sora","spotify","ss","staff","sticker",
  "sticker-alt","stickercrop","stickertelegram","stupid","sudo","tag","tagall","tagnotadmin","take","textmaker",
  "tictactoe","tiktok","topmembers","translate","trivia","truth","tts","twitter","unban","unmute","update",
  "url","video","viewonce","vv2","warn","warnings","wasted","weather","welcome"
] as const;

export async function registerCommandRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/commands/legacy", async () => ({
    source: "Knightbot-MD",
    total: legacyCommands.length,
    status: "catalogued_not_yet_ported",
    commands: legacyCommands.map((name) => ({ name, status: "pending_port" }))
  }));
}
