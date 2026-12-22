const { executeCommand } = require("../../core/command-registry");

async function handleWhatsAppMessage(sock, message) {
  const body = message.message?.conversation
    || message.message?.extendedTextMessage?.text
    || message.message?.imageMessage?.caption
    || message.message?.videoMessage?.caption
    || "";
  const prefix = process.env.BOT_PREFIX || ".";
  if (!body.startsWith(prefix)) return;

  const [name, ...args] = body.slice(prefix.length).trim().split(/\\s+/);
  if (!name) return;

  try {
    const response = await executeCommand(name, {
      platform: "whatsapp",
      sock,
      message,
      chatId: message.key.remoteJid,
      senderId: message.key.participant || message.key.remoteJid,
      args,
      text: args.join(" ")
    });
    if (response) {
      await sock.sendMessage(message.key.remoteJid, { text: response }, { quoted: message });
    }
  } catch (error) {
    console.error("[NOVARA/WhatsApp] Command failed:", name, error);
    await sock.sendMessage(message.key.remoteJid, { text: "NOVARA could not complete that command." }, { quoted: message });
  }
}

module.exports = { handleWhatsAppMessage };
