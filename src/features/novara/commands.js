"use strict";
const os = require("node:os");
const { registerCommand, getCommands } = require("../../core/command-registry");
const { generateText } = require("../ai/provider");
const { createPingResponse } = require("../utility/ping");
function registerNovaraCommands() {
  registerCommand({ name:"ping", aliases:["p","alive","bot","status"], description:"Verify NOVARA status, response timing and uptime.", execute:ctx=>createPingResponse({ message:ctx.message }) });
  registerCommand({ name:"about", aliases:["novara"], description:"About NOVARA.", execute:()=>"NOVARA — Unified WhatsApp + Discord assistant. Built for extensible commands, moderation, media, AI and automation." });
  registerCommand({ name:"info", aliases:["botinfo"], description:"Show NOVARA bot information.", execute:ctx => "🤖 NOVARA WhatsApp Bot\nVersion: " + (process.env.npm_package_version || "3.x") + "\nPlatform: " + (ctx.platform || "WhatsApp") + "\nUptime: " + Math.floor(process.uptime()) + " seconds\nCommands: " + getCommands({ platform: ctx.platform || "whatsapp" }).length });
  registerCommand({ name:"restart", description:"Safely reconnect this WhatsApp session (admin only).", permission:"admin", platforms:["whatsapp"], execute:ctx => { if (!ctx.sock?.end) return "Pa kapab rekòmanse sesyon sa a."; setTimeout(() => { try { ctx.sock.end(new Error("Restart requested by NOVARA admin")); } catch (error) { console.error("[NOVARA] restart failed:", error.message); } }, 700); return "♻️ NOVARA ap rekonekte sesyon WhatsApp sa a..."; } });
  registerCommand({ name:"uptime", aliases:["runtime"], description:"Show uptime and memory.", execute:() => {
    const seconds = Math.floor(process.uptime());
    const memory = Math.round(process.memoryUsage().rss / 1024 / 1024);
    return "⏱️ Uptime: " + seconds + "s\n🧠 RAM: " + memory + " MB\n🖥️ Host: " + os.platform();
  }});
  registerCommand({ name:"help", aliases:["menu","commands"], description:"List active commands.", execute:() => {
    const prefix = process.env.BOT_PREFIX || "!";
    const lines = getCommands({ platform:"whatsapp" }).map(c => "• " + prefix + c.name + " — " + c.description);
    return "🤖 NOVARA — TOUT KÒMAND DISPONIB\n\n" + lines.join("\n") + "\n\nTape " + prefix + "help pou wè lis la ankò.";
  }});
  registerCommand({ name:"id", description:"Show chat and user identifiers.", execute:ctx =>
    "User ID: " + ctx.senderId + (ctx.chatId ? "\nChat ID: " + ctx.chatId : ctx.guild ? "\nServer ID: " + ctx.guild.id : "")
  });
  registerCommand({ name:"owner", description:"Show owner contact information.", execute:() => {
    const owner = process.env.BOT_OWNER_NAME || "NOVARA Owner";
    const number = String(process.env.OWNER_NUMBER || "").replace(/\D/g, "");
    return number ? "👑 " + owner + "\nWhatsApp: https://wa.me/" + number : "👑 " + owner + "\nOwner contact is not configured.";
  }});
  registerCommand({ name:"ai", aliases:["gpt"], description:"AI assistant (OpenAI-compatible API).", execute:ctx => generateText(ctx.text) });
  registerCommand({ name:"chatbot", description:"Chat with the configured NOVARA AI provider.", execute:ctx => generateText(ctx.text) });
  registerCommand({ name:"features", description:"Show NOVARA feature modules.", execute:() =>
    "NOVARA modules: WhatsApp, Discord, moderation, media, AI, games, automation, health and admin tools."
  });
}
module.exports = { registerNovaraCommands };
