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
  "8ball": { aliases: ["ask"], description: "Reponn yon kesyon wi/non." }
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
  if (command === "time") {
    return `🕒 Dat ak lè sèvè a (UTC): ${new Date().toISOString()}`;
  }
  if (command === "joke") return `😂 ${pick(JOKES)}`;
  if (command === "quote") return `💡 “${pick(QUOTES)}”`;
  if (command === "fact") return `🧠 Èske w te konnen? ${pick(FACTS)}`;
  if (command === "8ball") {
    if (!args.length) return "❓ Itilizasyon: !8ball poze kesyon ou an.";
    return `🎱 ${pick(EIGHT_BALL)}`;
  }
  return null;
}

module.exports = { COMMANDS, executeCommand, getCommandName };
