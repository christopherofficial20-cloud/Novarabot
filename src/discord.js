const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder
} = require("discord.js");

const { withSpan, SpanKind } = require("./tracing");
const { handleDiscordMessage } = require("./platforms/discord/command-handler");

const TICKET_TOPIC_PREFIX = "novara-ticket:";

const commands = [
  new SlashCommandBuilder()
    .setName("support")
    .setDescription("Open a private NOVARA support ticket")
    .addStringOption(option =>
      option.setName("category")
        .setDescription("What do you need help with?")
        .setRequired(true)
        .addChoices(
          { name: "Account", value: "account" },
          { name: "Payments", value: "payments" },
          { name: "Technical", value: "technical" },
          { name: "Other", value: "other" }
        ))
    .addStringOption(option =>
      option.setName("details")
        .setDescription("Describe the problem")
        .setRequired(true)
        .setMaxLength(1000)),
  new SlashCommandBuilder()
    .setName("ticket-close")
    .setDescription("Close the current NOVARA support ticket"),
  new SlashCommandBuilder()
    .setName("ticket-claim")
    .setDescription("Assign the current ticket to you")
].map(command => command.toJSON());

function isStaff(interaction) {
  const roleId = process.env.SUPPORT_STAFF_ROLE_ID;
  if (!roleId) return false;

  // discord.js may expose a cached GuildMember or the raw API role ID array.
  const roles = interaction.member?.roles;
  if (roles?.cache?.has) return roles.cache.has(roleId);
  if (Array.isArray(roles)) return roles.includes(roleId);
  return false;
}

function ticketOwnerId(channel) {
  const match = channel?.topic?.match(/^novara-ticket:(\d+):/);
  return match?.[1] || null;
}

function isTicket(channel) {
  return Boolean(channel?.topic?.startsWith(TICKET_TOPIC_PREFIX));
}

async function openTicket(interaction) {
  const staffRoleId = process.env.SUPPORT_STAFF_ROLE_ID;
  if (!staffRoleId) {
    return interaction.reply({
      content: "⚠️ NOVARA support poko konfigire. Administratè a dwe mete SUPPORT_STAFF_ROLE_ID nan Railway.",
      ephemeral: true
    });
  }

  if (!interaction.guild || !interaction.guild.roles.cache.has(staffRoleId)) {
    return interaction.reply({
      content: "⚠️ Wòl sipò a pa jwenn nan sèvè sa a. Verifye SUPPORT_STAFF_ROLE_ID nan Railway.",
      ephemeral: true
    });
  }

  const existing = interaction.guild.channels.cache.find(channel =>
    channel.type === ChannelType.GuildText &&
    channel.topic?.startsWith(`${TICKET_TOPIC_PREFIX}${interaction.user.id}:`) &&
    channel.topic.endsWith(":open")
  );

  if (existing) {
    return interaction.reply({
      content: `Ou deja gen yon tikè ouvè: ${existing}`,
      ephemeral: true
    });
  }

  const category = interaction.options.getString("category", true);
  const details = interaction.options.getString("details", true);
  const categoryId = process.env.SUPPORT_CATEGORY_ID;
  const channel = await interaction.guild.channels.create({
    name: `ticket-${interaction.user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 90),
    type: ChannelType.GuildText,
    ...(categoryId ? { parent: categoryId } : {}),
    topic: `${TICKET_TOPIC_PREFIX}${interaction.user.id}:open`,
    permissionOverwrites: [
      { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: interaction.user.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
      },
      {
        id: staffRoleId,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages]
      },
      {
        id: interaction.client.user.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels]
      }
    ]
  });

  const embed = new EmbedBuilder()
    .setColor(0xD6B56D)
    .setTitle("NOVARA Support")
    .setDescription("Yon manm ekip sipò a ap ede w isit la. Se sèlman ou menm ak ekip sipò a ki ka wè chanèl sa a.")
    .addFields(
      { name: "User", value: `${interaction.user} (${interaction.user.id})` },
      { name: "Category", value: category, inline: true },
      { name: "Details", value: details }
    )
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("novara-ticket-claim").setLabel("Claim ticket").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("novara-ticket-close").setLabel("Close ticket").setStyle(ButtonStyle.Danger)
  );

  await channel.send({
    content: `<@&${staffRoleId}> nouvo demann sipò!`,
    embeds: [embed],
    components: [row],
    allowedMentions: { roles: [staffRoleId] }
  });

  return interaction.reply({ content: `✅ Tikè ou kreye: ${channel}`, ephemeral: true });
}

async function claimTicket(interaction) {
  if (!isTicket(interaction.channel)) {
    return interaction.reply({ content: "Kòmand sa a mache sèlman andedan yon tikè NOVARA.", ephemeral: true });
  }
  if (!isStaff(interaction)) {
    return interaction.reply({ content: "Se ekip sipò NOVARA sèlman ki ka pran yon tikè.", ephemeral: true });
  }
  await interaction.reply({ content: `🧑‍💻 ${interaction.user} pran responsablite tikè sa a.` });
}

async function closeTicket(interaction) {
  const channel = interaction.channel;
  if (!isTicket(channel)) {
    return interaction.reply({ content: "Kòmand sa a mache sèlman andedan yon tikè NOVARA.", ephemeral: true });
  }
  const ownerId = ticketOwnerId(channel);
  if (!ownerId) {
    return interaction.reply({ content: "⚠️ Tikè sa a pa gen yon pwopriyetè valab.", ephemeral: true });
  }
  if (interaction.user.id !== ownerId && !isStaff(interaction)) {
    return interaction.reply({ content: "Se moun ki ouvri tikè a oswa ekip sipò a ki ka fèmen li.", ephemeral: true });
  }

  await channel.permissionOverwrites.edit(ownerId, {
    ViewChannel: false,
    SendMessages: false
  });
  await channel.setTopic(`${TICKET_TOPIC_PREFIX}${ownerId}:closed`);
  await channel.setName(`closed-${channel.name}`.slice(0, 100));
  await interaction.reply({ content: `🔒 Tikè a fèmen pa ${interaction.user}. Ekip sipò a ka toujou wè achiv la.` });
}

async function startDiscord() {
  const token = process.env.DISCORD_BOT_TOKEN;
  const clientId = process.env.DISCORD_CLIENT_ID;
  const guildId = process.env.DISCORD_GUILD_ID;

  if (!token || !clientId) {
    console.error("[NOVARA/Discord] Startup skipped: DISCORD_BOT_TOKEN and DISCORD_CLIENT_ID must both be set in Railway.");
    return null;
  }

  if (!guildId) {
    console.warn("[NOVARA/Discord] DISCORD_GUILD_ID is missing. Commands will be registered globally and may take longer to appear.");
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.DirectMessages] });

  client.once(Events.ClientReady, async readyClient => {
    console.log(`[NOVARA/Discord] Support system online as ${readyClient.user.tag}`);
    try {
      const rest = new REST({ version: "10" }).setToken(token);
      const route = guildId
        ? Routes.applicationGuildCommands(clientId, guildId)
        : Routes.applicationCommands(clientId);
      await rest.put(route, { body: commands });
      console.log(`[NOVARA/Discord] Registered ${commands.length} support slash commands ${guildId ? `for guild ${guildId}` : "globally"}.`);
    } catch (error) {
      console.error("[NOVARA/Discord] Slash-command registration failed. Check DISCORD_CLIENT_ID, DISCORD_GUILD_ID, bot authorization, and applications.commands scope:", error.message);
    }
  });

  client.on(Events.InteractionCreate, async interaction => {
    try {
      await withSpan(
        "discord support interaction",
        { root: true, kind: SpanKind.CONSUMER, attributes: { "messaging.system": "discord" } },
        async () => {
          if (interaction.isChatInputCommand()) {
            if (interaction.commandName === "support") return openTicket(interaction);
            if (interaction.commandName === "ticket-close") return closeTicket(interaction);
            if (interaction.commandName === "ticket-claim") return claimTicket(interaction);
          }

          if (interaction.isButton()) {
            if (interaction.customId === "novara-ticket-close") return closeTicket(interaction);
            if (interaction.customId === "novara-ticket-claim") return claimTicket(interaction);
          }
        }
      );
    } catch (error) {
      console.error("[NOVARA/Discord] Support interaction failed:", error);
      const payload = { content: "❌ Gen yon erè pandan sistèm sipò NOVARA t ap trete demann lan.", ephemeral: true };
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(payload).catch(() => {});
      } else {
        await interaction.reply(payload).catch(() => {});
      }
    }
  });

  client.on(Events.MessageCreate, message => handleDiscordMessage(message));

  try {
    await client.login(token);
    return client;
  } catch (error) {
    console.error("[NOVARA/Discord] Login failed. Verify DISCORD_BOT_TOKEN and bot access.", error.message);
    client.destroy();
    return null;
  }
}

module.exports = { startDiscord, isStaff, ticketOwnerId, isTicket };
