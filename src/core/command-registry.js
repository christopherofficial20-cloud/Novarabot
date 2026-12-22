const startedAt = Date.now();
const commands = new Map();

function register(command) {
  if (!command?.name || typeof command.execute !== "function") {
    throw new TypeError("A command requires a name and execute function.");
  }
  commands.set(command.name.toLowerCase(), command);
  for (const alias of command.aliases || []) commands.set(alias.toLowerCase(), command);
}

register({
  name: "ping",
  aliases: ["p"],
  description: "Check whether NOVARA is responding.",
  async execute() {
    return \`Pong! NOVARA is online.\nUptime: \${Math.floor(process.uptime())}s\`;
  }
});

register({
  name: "alive",
  aliases: ["bot"],
  description: "Show NOVARA status.",
  async execute() {
    return \`🤖 NOVARA is active.\nPlatform services are running.\nUptime: \${Math.floor(process.uptime())}s\`;
  }
});

register({
  name: "help",
  aliases: ["menu"],
  description: "Show available commands.",
  async execute() {
    const unique = [...new Set(commands.values())];
    return \`🤖 NOVARA COMMANDS\n\n\${unique.map(c => \`• \${c.name} — \${c.description}\`).join("\n")}\n\nMore legacy commands are being reviewed and migrated.\`;
  }
});

async function executeCommand(name, context) {
  const command = commands.get(String(name || "").toLowerCase());
  if (!command) return null;
  return command.execute(context);
}

module.exports = { register, executeCommand, startedAt };
