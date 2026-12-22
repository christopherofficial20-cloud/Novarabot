"use strict";
const os = require("node:os");
const { registerCommand, getCommands } = require("../../core/command-registry");
const { generateText } = require("../ai/provider");
function registerNovaraCommands() {
  registerCommand({ name:"ping", aliases:["p"], description:"Verify that NOVARA is responding.", execute:()=>"Pong! NOVARA is online." });
  registerCommand({ name:"alive", aliases:["bot"], description:"Show bot status.", execute:()=>"🤖 NOVARA is active." });
  registerCommand({ name:"about", aliases:["novara"], description:"About NOVARA.", execute:()=>"NOVARA — Unified WhatsApp + Discord assistant. Built for extensible commands, moderation, media, AI and automation." });
  registerCommand({ name:"uptime", aliases:["runtime"], description:"Show uptime and memory.", execute:() => {
    const seconds = Math.floor(process.uptime());
    const memory = Math.round(process.memoryUsage().rss / 1024 / 1024);
    return "⏱️ Uptime: " + seconds + "s\n🧠 RAM: " + memory + " MB\n🖥️ Host: " + os.platform();
  }});
  registerCommand({ name:"help", aliases:["menu","commands"], description:"List active commands.", execute:() => {
    const lines = getCommands().map(c => "• ." + c.name + " — " + c.description);
    return "🤖 NOVARA COMMANDS\n\n" + lines.join("\n") + "\n\nLegacy modules are being adapted and tested before activation.";
  }});
  registerCommand({ name:"id", description:"Show chat and user identifiers.", execute:ctx =>
    "User ID: " + ctx.senderId + (ctx.chatId ? "\nChat ID: " + ctx.chatId : ctx.guild ? "\nServer ID: " + ctx.guild.id : "")
  });
  registerCommand({ name:"owner", description:"Show owner configuration status.", execute:() =>
    process.env.OWNER_NUMBER || process.env.OWNER_DISCORD_ID ? "NOVARA owner is configured." : "Owner contact is not configured."
  });
  registerCommand({ name:"groupinfo", description:"Show current group/server details.", execute:async ctx => {
    if (ctx.platform === "discord") return ctx.guild ? "Server: " + ctx.guild.name + "\nMembers: " + ctx.guild.memberCount : "This command needs a server.";
    if (!ctx.isGroup) return "Use this command inside a WhatsApp group.";
    const g = await ctx.sock.groupMetadata(ctx.chatId);
    return "Group: " + g.subject + "\nMembers: " + g.participants.length + "\nOwner: " + (g.owner || "unknown");
  }});
  registerCommand({ name:"ai", aliases:["gpt"], description:"AI assistant (OpenAI-compatible API).", execute:ctx => generateText(ctx.text) });
  registerCommand({ name:"chatbot", description:"Chat with the configured NOVARA AI provider.", execute:ctx => generateText(ctx.text) });
  registerCommand({ name:"features", description:"Show NOVARA feature modules.", execute:() =>
    "NOVARA modules: WhatsApp, Discord, moderation, media, AI, games, automation, health and admin tools."
  });
}
module.exports = { registerNovaraCommands };
