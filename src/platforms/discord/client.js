"use strict";
const { Client, GatewayIntentBits, Events } = require("discord.js");
const { handleDiscordMessage } = require("./command-handler");

async function startDiscord() {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) throw new Error("Missing DISCORD_BOT_TOKEN.");
  const client = new Client({ intents:[
    GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, GatewayIntentBits.DirectMessages
  ]});
  client.once(Events.ClientReady, c => console.log("[NOVARA/Discord] connected as", c.user.tag));
  client.on(Events.MessageCreate, handleDiscordMessage);
  await client.login(token);
  return client;
}
module.exports = { startDiscord };
