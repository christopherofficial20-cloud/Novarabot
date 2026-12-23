import "dotenv/config";
import {
  AttachmentBuilder,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder
} from "discord.js";
import pino from "pino";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });
const token = process.env.DISCORD_BOT_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;
const whatsappUrl = (process.env.WHATSAPP_CONTROL_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");
const controlToken = process.env.WHATSAPP_CONTROL_TOKEN;
const allowedIds = new Set((process.env.DISCORD_ADMIN_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean));

if (!token || !clientId) throw new Error("DISCORD_BOT_TOKEN and DISCORD_CLIENT_ID are required.");
if (!controlToken || Buffer.byteLength(controlToken) < 32) throw new Error("WHATSAPP_CONTROL_TOKEN must be configured with at least 32 bytes.");
if (allowedIds.size === 0) throw new Error("Set DISCORD_ADMIN_IDS to a comma-separated list of trusted Discord user IDs.");

const commands = [
  new SlashCommandBuilder().setName("bot-status").setDescription("Show NOVARA WhatsApp and Discord status."),
  new SlashCommandBuilder().setName("bot-start").setDescription("Start or resume the NOVARA WhatsApp engine."),
  new SlashCommandBuilder().setName("bot-stop").setDescription("Pause the NOVARA WhatsApp engine."),
  new SlashCommandBuilder().setName("bot-restart").setDescription("Restart the NOVARA WhatsApp connection."),
  new SlashCommandBuilder().setName("bot-qr").setDescription("Show a private, temporary WhatsApp QR code."),
  new SlashCommandBuilder().setName("bot-pair").setDescription("Request a WhatsApp pairing code.")
    .addStringOption(option => option.setName("phone").setDescription("Phone with country code, digits only, e.g. 509XXXXXXXX").setRequired(true)),
  new SlashCommandBuilder().setName("bot-help").setDescription("Show NOVARA administration commands.")
].map(command => command.toJSON());

const rest = new REST({ version: "10" }).setToken(token);
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

async function whatsapp(path: string, method: "GET" | "POST" = "GET", body?: unknown): Promise<any> {
  const response = await fetch(`${whatsappUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${controlToken}`,
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000)
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const message = typeof payload.message === "string" ? payload.message :
      typeof payload.error === "string" ? payload.error : `HTTP ${response.status}`;
    throw new Error(message);
  }
  return payload;
}

client.once(Events.ClientReady, async readyClient => {
  try {
    const route = guildId ? Routes.applicationGuildCommands(clientId, guildId) : Routes.applicationCommands(clientId);
    await rest.put(route, { body: commands });
    logger.info({ tag: readyClient.user.tag, commandCount: commands.length, scope: guildId ? "guild" : "global" }, "NOVARA Discord Control Center ready.");
  } catch (error) {
    logger.error({ err: error }, "Could not register Discord slash commands.");
  }
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (!allowedIds.has(interaction.user.id)) {
    await interaction.reply({ content: "Ou pa otorize pou itilize kòmand administrasyon NOVARA yo.", ephemeral: true });
    return;
  }

  const name = interaction.commandName;
  if (name === "bot-help") {
    await interaction.reply({
      content: "**NOVARA Admin**\n/bot-status — estati sèvis yo\n/bot-start — rekòmanse motè WhatsApp\n/bot-stop — kanpe motè WhatsApp\n/bot-restart — rekonekte WhatsApp\n/bot-qr — QR prive\n/bot-pair phone — kòd koneksyon prive",
      ephemeral: true
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  try {
    if (name === "bot-status") {
      const state = await whatsapp("/internal/v1/whatsapp/status");
      const embed = new EmbedBuilder().setTitle("NOVARA System Status")
        .addFields(
          { name: "Discord", value: "Online", inline: true },
          { name: "WhatsApp", value: String(state.status ?? "unknown"), inline: true },
          { name: "Registered", value: state.authenticated ? "Yes" : "No", inline: true }
        ).setTimestamp();
      await interaction.editReply({ embeds: [embed] });
      return;
    }
    if (name === "bot-start" || name === "bot-stop" || name === "bot-restart") {
      const action = name === "bot-start" ? "start" : name === "bot-stop" ? "stop" : "restart";
      const result = await whatsapp(`/internal/v1/whatsapp/${action}`, "POST");
      await interaction.editReply(`NOVARA WhatsApp: demann **${action}** voye. ${String(result.message ?? "")}`);
      return;
    }
    if (name === "bot-qr") {
      const result = await whatsapp("/internal/v1/whatsapp/qr");
      const dataUrl = String(result.qrDataUrl ?? "");
      const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) throw new Error("QR response was invalid.");
      const encodedImage = match[1];
      if (!encodedImage) throw new Error("QR response was invalid.");
      const image = new AttachmentBuilder(Buffer.from(encodedImage, "base64"), { name: "novara-whatsapp-qr.png" });
      const embed = new EmbedBuilder().setTitle("NOVARA WhatsApp QR")
        .setDescription("Eskane kòd la touswit. Pa pataje imaj sa a; li bay aksè sou kont WhatsApp la.")
        .setImage("attachment://novara-whatsapp-qr.png")
        .setFooter({ text: `Expires: ${String(result.expiresAt ?? "soon")}` });
      await interaction.editReply({ embeds: [embed], files: [image] });
      return;
    }
    if (name === "bot-pair") {
      const phoneNumber = interaction.options.getString("phone", true);
      const result = await whatsapp("/internal/v1/whatsapp/pairing-code", "POST", { phoneNumber });
      await interaction.editReply(`**WhatsApp Pairing Code:** \`${String(result.pairingCode)}\`\nAntre kòd la nan WhatsApp → Linked devices. Pa pataje l ak pèsonn.`);
      return;
    }
    await interaction.editReply("Kòmand sa a poko disponib.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    logger.warn({ command: name, error: message }, "NOVARA admin command failed.");
    await interaction.editReply(`Pa t kapab egzekite kòmand lan: ${message}`);
  }
});

client.on(Events.Error, error => logger.error({ err: error }, "Discord client error"));
await client.login(token);

async function shutdown(): Promise<void> {
  client.destroy();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
