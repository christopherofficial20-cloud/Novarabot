"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { registerCommand } = require("../../core/command-registry");
const { getAntilinkConfig, setAntilinkConfig } = require("./antilink");
const { getBadwordConfig, updateBadwordConfig } = require("./antibadword");
const { getAntitagConfig, setAntitagEnabled } = require("./antitag");
const { getAntibotConfig, setAntibotEnabled } = require("./antibot");
const { getAutoreadConfig, setAutoreadEnabled } = require("../utility/autoread");
const { getAutotypingConfig, setAutotypingEnabled } = require("../utility/autotyping");

const warningFile = path.join(process.env.NOVARA_DATA_DIR || path.join(process.cwd(), "data"), "warnings.json");
const groupOnly = ctx => Boolean(ctx.isGroup && (ctx.platform === "whatsapp" ? String(ctx.chatId).endsWith("@g.us") : ctx.guild));
const replyTarget = ctx => ctx.mentionedJids?.[0] || ctx.repliedParticipant || null;
const warningScope = ctx => ctx.platform === "discord" ? ctx.guild?.id : ctx.chatId;
const mentionText = id => "@" + String(id).split("@")[0].split(":")[0];

function loadWarnings() {
  try { return JSON.parse(fs.readFileSync(warningFile, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") console.error("[NOVARA] warning store:", error.message); return {}; }
}
function saveWarnings(data) {
  fs.mkdirSync(path.dirname(warningFile), { recursive: true });
  const temp = warningFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(temp, warningFile);
}
async function whatsappGroup(ctx) {
  if (!groupOnly(ctx) || ctx.platform !== "whatsapp") throw new Error("WhatsApp group only.");
  const meta = await ctx.sock.groupMetadata(ctx.chatId);
  const botId = String(ctx.sock.user?.id || "").split(":")[0];
  const botAdmin = Boolean(botId) && (meta.participants || []).some(p => p.admin && [p.id, p.jid, p.phoneNumber].some(v => String(v || "").split(":")[0] === botId));
  if (!botAdmin) throw new Error("NOVARA dwe admin gwoup la anvan.");
  return meta;
}
async function ensureDiscordBotPermission(ctx, permission) {
  const me = ctx.guild?.members?.me;
  if (!me || !me.permissions.has(permission)) throw new Error("NOVARA pa gen pèmisyon Discord ki nesesè.");
}
async function changeMembers(ctx, action) {
  const targets = ctx.mentionedJids?.length ? ctx.mentionedJids : (replyTarget(ctx) ? [replyTarget(ctx)] : []);
  if (!targets.length) return "Mete tag moun nan oswa reponn mesaj li.";
  if (targets.length > 10) return "Limit la se 10 moun pou chak aksyon.";
  if (ctx.platform === "whatsapp") {
    const meta = await whatsappGroup(ctx);
    const ids = new Set((meta.participants || []).map(p => p.id));
    const valid = targets.filter(id => ids.has(id));
    if (!valid.length) return "Moun sa yo pa nan gwoup la.";
    await ctx.sock.groupParticipantsUpdate(ctx.chatId, valid, action);
    return "Aksyon " + action + " fèt pou: " + valid.map(mentionText).join(", ");
  }
  if (ctx.platform === "discord") {
    if (!groupOnly(ctx)) return "Kòmand sa a bezwen yon sèvè Discord.";
    const permission = action === "remove" ? "KickMembers" : "ManageRoles";
    await ensureDiscordBotPermission(ctx, permission);
    const results = [];
    for (const id of targets) {
      const member = await ctx.guild.members.fetch(id).catch(() => null);
      if (!member) continue;
      if (action === "remove") await member.kick("NOVARA moderation command");
      else if (action === "promote") return "Pou Discord, bay wòl yo ak yon kòmand wòl espesifik; promote WhatsApp pa aplikab.";
      else return "Demote WhatsApp pa aplikab dirèkteman nan Discord.";
      results.push(member.user.tag);
    }
    return results.length ? "Aksyon fèt: " + results.join(", ") : "Pa jwenn okenn manm valab.";
  }
  return "Platfòm sa a pa sipòte aksyon an.";
}
function registerModerationCommands() {
  registerCommand({ name:"autotyping", description:"Montre yon endikatè ekriti pandan NOVARA ap prepare repons (pwopriyetè sèlman).", platforms:["whatsapp"], execute:ctx => {
    if (!ctx.isOwner && !ctx.message?.key?.fromMe) return "Kòmand sa a rezève pou pwopriyetè NOVARA.";
    const action = String(ctx.args?.[0] || "get").toLowerCase();
    if (action === "get" || action === "status") return "Auto-typing: " + (getAutotypingConfig().enabled ? "ON" : "OFF");
    if (!["on","off"].includes(action)) return "Itilizasyon: .autotyping on | off";
    setAutotypingEnabled(action === "on");
    return action === "on" ? "Auto-typing aktive." : "Auto-typing dezaktive.";
  }});
  registerCommand({ name:"autoread", description:"Aktive oswa dezaktive konfimasyon lekti mesaj yo (pwopriyetè sèlman).", platforms:["whatsapp"], execute:ctx => {
    if (!ctx.isOwner && !ctx.message?.key?.fromMe) return "Kòmand sa a rezève pou pwopriyetè NOVARA.";
    const action = String(ctx.args?.[0] || "get").toLowerCase();
    if (action === "get" || action === "status") return "Auto-read: " + (getAutoreadConfig().enabled ? "ON" : "OFF");
    if (!["on","off"].includes(action)) return "Itilizasyon: .autoread on | off";
    setAutoreadEnabled(action === "on");
    return action === "on" ? "Auto-read aktive." : "Auto-read dezaktive.";
  }});
  registerCommand({ name:"antilink", description:"Efase otomatikman lyen manm poste nan gwoup WhatsApp la.", permission:"admin", platforms:["whatsapp"], execute:async ctx => {
    if (!groupOnly(ctx) || !ctx.chatId?.endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
    const action = String(ctx.args?.[0] || "get").toLowerCase();
    if (action === "get" || !action) {
      const cfg = getAntilinkConfig(ctx.chatId);
      return "Pwoteksyon lyen: " + (cfg.enabled ? "ON" : "OFF") + "\
Itilize .antilink on oswa .antilink off.";
    }
    if (!["on","off"].includes(action)) return "Itilizasyon: .antilink on | off";
    const meta = await ctx.sock.groupMetadata(ctx.chatId);
    const botId = String(ctx.sock.user?.id || ctx.sock.user?.lid || "").split(":")[0];
    const botAdmin = (meta.participants || []).some(p =>
      ["admin","superadmin"].includes(p.admin) &&
      [p.id,p.jid,p.phoneNumber].some(v => String(v || "").split(":")[0] === botId)
    );
    if (action === "on" && !botAdmin) return "Mete NOVARA kòm admin gwoup la anvan pou li kapab efase lyen.";
    setAntilinkConfig(ctx.chatId, action === "on");
    return action === "on" ? "Pwoteksyon lyen aktive. NOVARA ap efase lyen manm ki pa admin poste." : "Pwoteksyon lyen dezaktive.";
  }});

  registerCommand({ name:"antitag", description:"Efase mesaj ki tag twòp manm nan gwoup WhatsApp la.", permission:"admin", platforms:["whatsapp"], execute:async ctx => {
    if (!groupOnly(ctx) || !ctx.chatId?.endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
    const action = String(ctx.args?.[0] || "get").toLowerCase();
    if (!["on","off","get","status"].includes(action)) return "Itilizasyon: .antitag on | off | get";
    if (action === "get" || action === "status") return "Pwoteksyon anti-tag: " + (getAntitagConfig(ctx.chatId).enabled ? "ON" : "OFF");
    if (action === "on") {
      const meta = await ctx.sock.groupMetadata(ctx.chatId);
      const botId = ctx.sock.user?.id || ctx.sock.user?.lid;
      const botAdmin = (meta.participants || []).some(p => ["admin","superadmin"].includes(p.admin) && [p.id,p.jid,p.phoneNumber].some(v => String(v || "").split(":")[0] === String(botId || "").split(":")[0]));
      if (!botAdmin) return "Mete NOVARA kòm admin gwoup la anvan pou li kapab efase mesaj.";
    }
    setAntitagEnabled(ctx.chatId, action === "on");
    return action === "on" ? "Pwoteksyon anti-tag aktive. Mesaj ki tag omwen mwatye gwoup la (oswa 10 moun) ap efase. Admin yo pa afekte." : "Pwoteksyon anti-tag dezaktive.";
  }});
  registerCommand({ name:"antibadword", aliases:["badword"], description:"Jere mo ki entèdi nan gwoup WhatsApp la.", permission:"admin", platforms:["whatsapp"], execute:async ctx => {
    if (!groupOnly(ctx) || !ctx.chatId?.endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
    const [actionRaw, ...valueParts] = ctx.args || [];
    const action = String(actionRaw || "get").toLowerCase();
    const value = valueParts.join(" ").trim();
    if (action === "get" || action === "list") {
      const cfg = getBadwordConfig(ctx.chatId);
      return "Pwoteksyon move mo: " + (cfg.enabled ? "ON" : "OFF") + "\
Mo bloke: " + (cfg.words.length ? cfg.words.join(", ") : "Pa gen mo ajoute.") + "\
Itilizasyon: .antibadword on|off|add <mo>|remove <mo>|list";
    }
    if (action === "on" || action === "off") {
      const meta = await ctx.sock.groupMetadata(ctx.chatId);
      const botId = ctx.sock.user?.id || ctx.sock.user?.lid;
      const botAdmin = (meta.participants || []).some(p => ["admin","superadmin"].includes(p.admin) && [p.id,p.jid,p.phoneNumber].some(v => String(v || "").split(":")[0] === String(botId || "").split(":")[0]));
      if (action === "on" && !botAdmin) return "Mete NOVARA kòm admin gwoup la anvan.";
      updateBadwordConfig(ctx.chatId, cfg => ({ ...cfg, enabled: action === "on" }));
      return action === "on" ? "Pwoteksyon move mo aktive." : "Pwoteksyon move mo dezaktive.";
    }
    if (action === "add" || action === "remove") {
      if (!value) return "Bay mo a. Egzanp: .antibadword add mo-a";
      updateBadwordConfig(ctx.chatId, cfg => {
        const word = value.toLocaleLowerCase().replace(/\s+/g, " ").slice(0, 64);
        const words = new Set(cfg.words);
        if (action === "add") words.add(word); else words.delete(word);
        return { ...cfg, words: [...words].slice(0, 100) };
      });
      return action === "add" ? "Mo a ajoute nan lis entèdi a." : "Mo a retire nan lis la.";
    }
    return "Itilizasyon: .antibadword on|off|add <mo>|remove <mo>|list";
  }});
  registerCommand({ name:"antibot", description:"Detekte ID mesaj ki sanble soti nan lòt bot nan gwoup WhatsApp la; avètisman sèlman.", permission:"admin", platforms:["whatsapp"], execute:ctx => {
    if (!groupOnly(ctx) || !ctx.chatId?.endsWith("@g.us")) return "Kòmand sa a mache sèlman nan gwoup WhatsApp.";
    const action = String(ctx.args?.[0] || "get").toLowerCase();
    if (action === "get" || action === "status") return "Pwoteksyon antibot: " + (getAntibotConfig(ctx.chatId).enabled ? "ON" : "OFF") + "\nDeteksyon an baze sou modèl ID mesaj; li bay avètisman sèlman.";
    if (!["on","off"].includes(action)) return "Itilizasyon: .antibot on | off | get";
    setAntibotEnabled(ctx.chatId, action === "on");
    return action === "on" ? "Pwoteksyon antibot aktive. NOVARA ap avèti sèlman; li pap efase mesaj ni retire manm." : "Pwoteksyon antibot dezaktive.";
  }});
  registerCommand({ name:"kick", description:"Retire yon manm nan gwoup/sèvè a.", permission:"admin", execute:ctx => changeMembers(ctx, "remove") });
  registerCommand({ name:"promote", description:"Bay yon manm dwa admin nan WhatsApp.", permission:"admin", platforms:["whatsapp"], execute:ctx => changeMembers(ctx, "promote") });
  registerCommand({ name:"demote", description:"Retire dwa admin yon manm WhatsApp.", permission:"admin", platforms:["whatsapp"], execute:ctx => changeMembers(ctx, "demote") });
  registerCommand({ name:"mute", description:"Mete gwoup WhatsApp la sou admin-only.", permission:"admin", platforms:["whatsapp"], execute:async ctx => {
    await whatsappGroup(ctx); await ctx.sock.groupSettingUpdate(ctx.chatId, "announcement"); return "Gwoup la an mòd admin-only.";
  }});
  registerCommand({ name:"unmute", description:"Pèmèt tout manm pale ankò nan WhatsApp.", permission:"admin", platforms:["whatsapp"], execute:async ctx => {
    await whatsappGroup(ctx); await ctx.sock.groupSettingUpdate(ctx.chatId, "not_announcement"); return "Tout manm kapab pale ankò.";
  }});
  registerCommand({ name:"resetlink", description:"Revoke ansyen lyen envitasyon WhatsApp la.", permission:"admin", platforms:["whatsapp"], execute:async ctx => {
    await whatsappGroup(ctx); const code = await ctx.sock.groupRevokeInvite(ctx.chatId); return "Nouvo lyen gwoup la: https://chat.whatsapp.com/" + code;
  }});
  registerCommand({ name:"tagall", aliases:["tag","mention"], description:"Tag manm gwoup la (maksimòm 100).", permission:"admin", execute:async ctx => {
    if (ctx.platform === "whatsapp") {
      const meta = await whatsappGroup(ctx); const members = (meta.participants || []).slice(0,100);
      if (!members.length) return "Pa gen manm pou tag.";
      const mentions = members.map(p => p.id);
      await ctx.sock.sendMessage(ctx.chatId, { text: (ctx.text || "📢 Atansyon tout moun:") + "\n" + mentions.map(mentionText).join(" "), mentions });
      return null;
    }
    if (!groupOnly(ctx)) return "Kòmand sa a bezwen yon sèvè.";
    const members = await ctx.guild.members.fetch();
    const users = [...members.values()].filter(m => !m.user.bot).slice(0,50);
    return (ctx.text || "Atansyon tout moun:") + "\n" + users.map(m => "<@" + m.id + ">").join(" ");
  }});
  registerCommand({ name:"warn", description:"Bay yon manm yon avètisman.", permission:"admin", execute:ctx => {
    if (!groupOnly(ctx)) return "Kòmand sa a mache sèlman nan gwoup/sèvè.";
    const target = replyTarget(ctx); if (!target) return "Tag yon manm oswa reponn mesaj li.";
    const scope = warningScope(ctx); if (!scope) return "Gwoup/sèvè a pa disponib.";
    const data = loadWarnings(); data[scope] ||= {};
    data[scope][target] = (data[scope][target] || 0) + 1;
    saveWarnings(data);
    return "⚠️ Avètisman pou " + mentionText(target) + ": " + data[scope][target] + "/3.";
  }});
  registerCommand({ name:"warnings", description:"Gade kantite avètisman yon manm genyen.", permission:"admin", execute:ctx => {
    if (!groupOnly(ctx)) return "Kòmand sa a mache sèlman nan gwoup/sèvè.";
    const target = replyTarget(ctx); if (!target) return "Tag yon manm oswa reponn mesaj li.";
    const scope = warningScope(ctx); if (!scope) return "Gwoup/sèvè a pa disponib.";
    const data = loadWarnings(); const count = data[scope]?.[target] || 0;
    return mentionText(target) + " gen " + count + " avètisman.";
  }});
  registerCommand({ name:"groupstatus", description:"Montre enfòmasyon ak paramèt gwoup la.", permission:"admin", platforms:["whatsapp"], execute:async ctx => {
    const meta = await whatsappGroup(ctx);
    return "Gwoup: " + meta.subject + "\nManm: " + (meta.participants || []).length + "\nDeskripsyon: " + (meta.desc || "Pa gen deskripsyon.");
  }});
}
module.exports = { registerModerationCommands, loadWarnings };
