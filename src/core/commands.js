const os = require("node:os");

const COMMANDS = Object.freeze({
  help: { aliases: ["menu"], description: "Montre kòmand NOVARA yo." },
  ping: { aliases: [], description: "Teste repons bot la." },
  alive: { aliases: ["status"], description: "Verifye si NOVARA sou entènèt." },
  owner: { aliases: ["creator"], description: "Enfòmasyon sou pwopriyetè bot la." },
  uptime: { aliases: ["up"], description: "Montre depi konbyen tan bot la ap mache." },
  time: { aliases: ["date"], description: "Montre dat ak lè sèvè a an UTC." },
  joke: { aliases: ["blague"], description: "Rakonte yon ti blag." },
  quote: { aliases: ["citation"], description: "Bay yon pawòl motivasyon." },
  fact: { aliases: ["didyouknow"], description: "Bay yon ti enfòmasyon enteresan." },
  "8ball": { aliases: ["ask"], description: "Reponn yon kesyon wi/non." },
  truth: { aliases: ["verite"], description: "Bay yon kesyon verite." },
  dare: { aliases: ["defi"], description: "Bay yon defi amizan." },
  trivia: { aliases: ["quiz"], description: "Kòmanse yon kesyon kilti jeneral." },
  answer: { aliases: ["repons"], description: "Reponn kesyon trivia ki an kou." },
  coinflip: { aliases: ["flip"], description: "Lanse pyès lajan." },
  roll: { aliases: ["dice"], description: "Lanse yon zo." },
  choose: { aliases: ["pick"], description: "Chwazi yon opsyon o aza." },
  reverse: { aliases: ["backwards"], description: "Ekri tèks la tèt anba." },
  count: { aliases: ["length"], description: "Konte karaktè ak mo nan tèks la." },
  kick: { aliases: ["remove"], description: "Retire yon manm nan gwoup la (admin)." },
  promote: { aliases: ["admin"], description: "Bay yon manm dwa admin (admin)." },
  demote: { aliases: ["unadmin"], description: "Retire dwa admin yon manm (admin)." },
  tagall: { aliases: ["everyone"], description: "Mansyone manm gwoup la (admin)." },
  groupinfo: { aliases: ["infogroup"], description: "Montre enfòmasyon gwoup la." },
  compliment: { aliases: ["konpliman"], description: "Voye yon bèl pawòl bay yon moun." },
  roast: { aliases: ["gentleroast"], description: "Fè yon ti blag lejè sou yon moun ki dakò." },
  character: { aliases: ["karakte"], description: "Analiz karaktè amizan, san pretansyon." },
  ship: { aliases: ["match"], description: "Fè yon match amizan ant de manm gwoup." }
});

const JOKES = [
  "Poukisa òdinatè a te al kay doktè? Paske li te gen yon viris! 😄",
  "Ki sa yon telefòn di lè li fatige? Mwen bezwen yon ti rechaj! 🔋",
  "Poukisa pwogramè a renmen fènwa? Paske li pa renmen bug ki parèt nan limyè! 🐛"
];
const QUOTES = [
  "Gwo objektif mande pasyans, disiplin ak aksyon chak jou.",
  "Pa bezwen avanse vit; sa ki enpòtan se pa sispann avanse.",
  "Chak erè se yon okazyon pou aprann epi amelyore."
];
const FACTS = [
  "Yon jou sou Venis dire pi lontan pase yon ane sou Venis.",
  "Kè yon kolibri ka bat plizyè santèn fwa pa minit.",
  "Oseyan yo kouvri plis pase 70% sifas Latè."
];
const EIGHT_BALL = [
  "Wi, sa sanble posib. ✅",
  "Mwen panse wi. 👍",
  "Li twò bonè pou m di sa.",
  "Pa konte sou sa. 🙃",
  "Eseye poze kesyon an ankò pita."
];
const TRUTHS = [
  "Ki pi gwo rèv ou ta renmen reyalize?",
  "Ki abitid ou ta renmen amelyore?",
  "Ki pi bèl souvni ou genyen ak zanmi ou?",
  "Ki talan ou genyen moun pa konnen?"
];
const DARES = [
  "Voye yon emoji ki dekri atitid ou kounye a.",
  "Di yon bagay pozitif sou yon moun nan gwoup la.",
  "Ekri yon fraz san itilize lèt 'a'.",
  "Pataje yon objektif ou vle reyalize semèn sa a."
];
const TRIVIA = [
  { question: "Ki planèt yo rele Planèt Wouj la?", options: ["Venis", "Mas", "Jipitè", "Mèki"], answer: "Mas" },
  { question: "Konbyen kontinan ki genyen sou Latè?", options: ["5", "6", "7", "8"], answer: "7" },
  { question: "Ki oseyan ki pi gwo a?", options: ["Atlantik", "Endyen", "Aktik", "Pasifik"], answer: "Pasifik" },
  { question: "Ki lang yo pale plis kòm lang natif natal nan mond lan?", options: ["Angle", "Panyòl", "Chinwa mandaren", "Franse"], answer: "Chinwa mandaren" }
];
const activeTrivia = new Map();
const COMPLIMENTS = [
  "Ou gen yon bèl enèji! ✨",
  "Ou pote bon vib kote ou pase. 🌟",
  "Kreyativite ou merite aplodisman. 👏",
  "Ou gen plis kapasite pase ou panse. 💪",
  "Prezans ou fè diferans. 💛"
];
const GENTLE_ROASTS = [
  "Ou se moun ki toujou ap chèche Wi-Fi menm lè ou lakay ou. 📶😄",
  "Ou pran desizyon vit… apre 45 minit reflechi. 😂",
  "Ou gen anpil talan, sitou nan ranvwaye bagay pou demen. 😅",
  "Batri telefòn ou gen plis disiplin pase ou. 🔋"
];
const TRAITS = [
  "Kreyatif", "Detèmine", "Amikal", "Kirye", "Pozitif",
  "Òganize", "Kouraj", "Imajine", "Pasyan", "Enèjik"
];

function getCommandName(input) {
  const name = String(input || "").toLowerCase();
  for (const [command, config] of Object.entries(COMMANDS)) {
    if (command === name || config.aliases.includes(name)) return command;
  }
  return null;
}

function formatHelp() {
  return [
    "🤖 *NOVARA — Kòmand disponib*",
    "",
    ...Object.entries(COMMANDS).map(([name, config]) => `• ${name}${config.aliases.length ? ` (${config.aliases.join(", ")})` : ""} — ${config.description}`),
    "",
    `Prefix: ${process.env.BOT_PREFIX || "!"}`,
    "Plis kòmand Knightbot-MD ap ajoute pa etap apre adaptasyon ak tès."
  ].join("\n");
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function normalizeAnswer(value) {
  return String(value || "").trim().toLocaleLowerCase();
}

async function executeCommand(name, args = [], context = {}) {
  const command = getCommandName(name);
  if (!command) return null;

  if (command === "help") return formatHelp();
  if (command === "ping") {
    const elapsed = context.startedAt ? Math.max(0, Date.now() - context.startedAt) : 0;
    return `🏓 Pong! NOVARA aktif.\nRepons: ${elapsed} ms\nUptime: ${Math.floor(process.uptime())} segonn.`;
  }
  if (command === "alive") {
    return `🤖 NOVARA aktif!\nPlatfòm: ${context.platform || "unknown"}\nNode.js: ${process.version}\nSistèm: ${os.platform()}.`;
  }
  if (command === "owner") {
    const owner = process.env.BOT_OWNER_NAME || "NOVARA Owner";
    const contact = process.env.OWNER_NUMBER;
    return contact ? `👑 Pwopriyetè NOVARA: ${owner}\nWhatsApp: +${contact.replace(/\D/g, "")}` : `👑 Pwopriyetè NOVARA: ${owner}\nMete OWNER_NUMBER nan variables si ou vle montre nimewo WhatsApp la.`;
  }
  if (command === "uptime") {
    const total = Math.floor(process.uptime());
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return `⏱️ NOVARA ap mache depi ${hours} èdtan, ${minutes} minit ak ${seconds} segonn.`;
  }
  if (command === "time") return `🕒 Dat ak lè sèvè a (UTC): ${new Date().toISOString()}`;
  if (command === "joke") return `😂 ${pick(JOKES)}`;
  if (command === "quote") return `💡 “${pick(QUOTES)}”`;
  if (command === "fact") return `🧠 Èske w te konnen? ${pick(FACTS)}`;
  if (command === "8ball") {
    if (!args.length) return "❓ Itilizasyon: !8ball poze kesyon ou an.";
    return `🎱 ${pick(EIGHT_BALL)}`;
  }
  if (command === "truth") return `🟣 VERITE: ${pick(TRUTHS)}`;
  if (command === "dare") return `🔥 DEFI: ${pick(DARES)}`;
  if (command === "trivia") {
    const chatId = context.chatId || "default";
    const question = pick(TRIVIA);
    activeTrivia.set(chatId, question);
    return `🧠 *TRIVIA NOVARA*\n${question.question}\n\n${question.options.map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`).join("\n")}\n\nReponn ak !answer A, B, C oswa D.`;
  }
  if (command === "answer") {
    const chatId = context.chatId || "default";
    const question = activeTrivia.get(chatId);
    if (!question) return "❓ Pa gen kesyon trivia aktif. Ekri !trivia pou kòmanse.";
    if (!args.length) return "✍️ Itilizasyon: !answer A (oswa B, C, D).";
    const input = normalizeAnswer(args.join(" "));
    const selectedIndex = ["a", "b", "c", "d"].indexOf(input);
    const selected = selectedIndex >= 0 ? question.options[selectedIndex] : args.join(" ").trim();
    activeTrivia.delete(chatId);
    return normalizeAnswer(selected) === normalizeAnswer(question.answer)
      ? `✅ Bon repons! Se ${question.answer}.`
      : `❌ Se pa sa. Bon repons lan se ${question.answer}.`;
  }
  if (command === "coinflip") return pick(["🪙 PILE!", "🪙 FAS!"]);
  if (command === "roll") {
    const sides = Number(args[0] || 6);
    if (!Number.isInteger(sides) || sides < 2 || sides > 1000) return "❗ Itilizasyon: !roll [2-1000].";
    return `🎲 Ou lanse yon zo ${sides} fas: ${Math.floor(Math.random() * sides) + 1}`;
  }
  if (command === "choose") {
    const options = args.join(" ").split(",").map(item => item.trim()).filter(Boolean);
    if (options.length < 2) return "❗ Itilizasyon: !choose opsyon 1, opsyon 2, opsyon 3.";
    return `🤔 Mwen chwazi: ${pick(options)}`;
  }
  if (command === "reverse") {
    const value = args.join(" ");
    if (!value) return "❗ Itilizasyon: !reverse ekri tèks ou.";
    return Array.from(value).reverse().join("");
  }
  if (command === "count") {
    const value = args.join(" ").trim();
    if (!value) return "❗ Itilizasyon: !count ekri tèks ou.";
    const words = value.split(/\s+/).filter(Boolean).length;
    return `🔢 Tèks la gen ${Array.from(value).length} karaktè ak ${words} mo.`;
  }

  if (["compliment", "roast", "character"].includes(command)) {
    const target = (context.mentionedJids || [])[0];
    if (!target) return "✍️ Mansyone yon moun pou itilize kòmand sa a. Egzanp: !compliment @moun";
    const username = target.split("@")[0];
    if (command === "compliment") return { text: `💛 @${username}, ${pick(COMPLIMENTS)}`, mentions: [target] };
    if (command === "roast") return { text: `😄 @${username}, ${pick(GENTLE_ROASTS)} (Se blag sèlman!)`, mentions: [target] };
    const traits = [...TRAITS].sort(() => Math.random() - 0.5).slice(0, 4);
    return { text: `🔮 *ANALIZ AMIZAN*\n👤 @${username}\n✨ ${traits.join(" • ")}\n\nSa se yon jwèt, pa yon evalyasyon reyèl.`, mentions: [target] };
  }
  if (command === "ship") {
    const chatId = context.chatId || "";
    if (!chatId.endsWith("@g.us") || !context.sock) return "⛔ Kòmand !ship disponib sèlman nan gwoup WhatsApp.";
    try {
      const metadata = await context.sock.groupMetadata(chatId);
      const people = (metadata.participants || []).map(item => item.id).filter(id => id && id !== context.sock.user?.id);
      if (people.length < 2) return "❗ Gwoup la bezwen omwen de lòt manm pou fè match la.";
      const firstIndex = Math.floor(Math.random() * people.length);
      let secondIndex = Math.floor(Math.random() * (people.length - 1));
      if (secondIndex >= firstIndex) secondIndex += 1;
      const first = people[firstIndex];
      const second = people[secondIndex];
      const score = Math.floor(Math.random() * 101);
      return { text: `💘 *NOVARA MATCH*\n@ ${first.split("@")[0]} ❤️ @${second.split("@")[0]}\nAfichaj konpatibilite: ${score}%\n(Se yon jwèt o aza!)`.replace("@ ", "@"), mentions: [first, second] };
    } catch {
      return "❌ NOVARA pa rive jwenn lis manm gwoup la.";
    }
  }

  if (["kick", "promote", "demote", "tagall", "groupinfo"].includes(command)) {
    const chatId = context.chatId || "";
    if (!chatId.endsWith("@g.us") || !context.sock) {
      return "⛔ Kòmand sa a disponib sèlman nan gwoup WhatsApp.";
    }
    let metadata;
    try {
      metadata = await context.sock.groupMetadata(chatId);
    } catch {
      return "❌ NOVARA pa rive jwenn enfòmasyon gwoup la. Eseye ankò.";
    }
    const participants = metadata.participants || [];
    const normalizeJid = value => String(value || "").toLowerCase().replace(/:\d+@/, "@");
    const sender = normalizeJid(context.senderJid);
    const bot = normalizeJid(context.sock.user?.id);
    const senderRecord = participants.find(item => normalizeJid(item.id) === sender);
    const botRecord = participants.find(item => normalizeJid(item.id) === bot);
    const isAdmin = item => item?.admin === "admin" || item?.admin === "superadmin";
    if (!isAdmin(botRecord)) return "⛔ NOVARA dwe admin nan gwoup la pou l fè aksyon sa a.";
    if (command === "groupinfo") {
      const admins = participants.filter(isAdmin).length;
      return `📋 *ENFÒMASYON GWOUP*\nNon: ${metadata.subject || "San non"}\nManm: ${participants.length}\nAdmin: ${admins}\nID: ${chatId}`;
    }
    if (!isAdmin(senderRecord)) return "⛔ Se sèlman admin gwoup la ki ka itilize kòmand sa a.";
    if (command === "tagall") {
      const mentions = participants.map(item => item.id).filter(Boolean);
      if (!mentions.length) return "Pa gen manm pou mansyone.";
      const lines = mentions.map((jid, index) => `${index + 1}. @${jid.split("@")[0]}`);
      return { text: `📢 *ATANSYON TOUT MOUN*\n\n${lines.join("\n")}`, mentions };
    }
    const mentioned = context.mentionedJids || [];
    let target = mentioned[0] || "";
    if (!target) {
      const digits = args.join("").replace(/\D/g, "");
      if (digits) target = participants.find(item => item.id?.split("@")[0].replace(/\D/g, "").endsWith(digits))?.id || "";
    }
    const targetRecord = participants.find(item => normalizeJid(item.id) === normalizeJid(target));
    if (!targetRecord) return "✍️ Mansyone yon manm gwoup la pou NOVARA ka idantifye li.";
    if (normalizeJid(targetRecord.id) === bot) return "⛔ NOVARA pa ka fè aksyon sa a sou tèt li.";
    if (isAdmin(targetRecord) && command === "kick") return "⛔ NOVARA pap retire yon admin. Retire dwa admin li anvan.";
    try {
      const action = command === "kick" ? "remove" : command === "promote" ? "promote" : "demote";
      await context.sock.groupParticipantsUpdate(chatId, [targetRecord.id], action);
      const label = command === "kick" ? "retire nan gwoup la" : command === "promote" ? "vin admin" : "pèdi dwa admin";
      return `✅ @${targetRecord.id.split("@")[0]} ${label}.`;
    } catch (error) {
      console.error(`[NOVARA/WhatsApp] Group command ${command} failed:`, error);
      return "❌ WhatsApp pa t pèmèt aksyon an. Verifye dwa admin NOVARA yo.";
    }
  }
  return null;
}

module.exports = { COMMANDS, executeCommand, getCommandName };
