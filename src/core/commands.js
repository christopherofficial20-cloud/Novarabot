const os = require("node:os");

const COMMANDS = Object.freeze({
  help: { aliases: ["menu"], description: "Montre kòmand NOVARA yo." },
  ping: { aliases: [], description: "Teste repons bot la." },
  alive: { aliases: ["status"], description: "Verifye si NOVARA sou entènèt." },
  owner: { aliases: ["creator"], description: "Enfòmasyon sou pwopriyetè bot la." }
});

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
  return null;
}

module.exports = { COMMANDS, executeCommand, getCommandName };
