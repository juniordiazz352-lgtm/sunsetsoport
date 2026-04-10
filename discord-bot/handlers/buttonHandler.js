// ============================================================
//  handlers/buttonHandler.js — Maneja todos los botones
// ============================================================
const {
  ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, EmbedBuilder, PermissionFlagsBits,
  ButtonBuilder, ButtonStyle,
} = require('discord.js');
const db               = require('../utils/database');
const { generateTranscript } = require('../utils/transcript');

async function handleButton(interaction, client) {
  const { customId, guild, member, channel } = interaction;

  // ── Botón: Abrir modal de !embed ──────────────────────────
  if (customId === 'open_embed_modal') {
    const modal = new ModalBuilder()
      .setCustomId('embed_announce_modal')
      .setTitle('📢 Crear Embed de Anuncio');

    const titleInput = new TextInputBuilder()
      .setCustomId('embed_title')
      .setLabel('Título del anuncio')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(256);

    const descInput = new TextInputBuilder()
      .setCustomId('embed_desc')
      .setLabel('Descripción / contenido del anuncio')
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(4000);

    const colorInput = new TextInputBuilder()
      .setCustomId('embed_color')
      .setLabel('Color Hex (ej: #FF5733) — opcional')
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setPlaceholder('#5865F2');

    modal.addComponents(
      new ActionRowBuilder().addComponents(titleInput),
      new ActionRowBuilder().addComponents(descInput),
      new ActionRowBuilder().addComponents(colorInput),
    );

    return interaction.showModal(modal);
  }

  // ── Botones de ticket (panel dinámico): ticket_open_X ─────
  // customId formato: ticket_open_<labelSlug>_<panelId>
  if (customId.startsWith('ticket_open_')) {
    const parts    = customId.split('_');
    // ticket_open_LABEL_PANELID  → parts[2] = label, parts[3] = panelId
    const label    = parts[2] || 'soporte';
    const panelId  = parts[3] || '0';

    // Mostrar modal de formulario previo a la creación del ticket
    const modal = new ModalBuilder()
      .setCustomId(`ticket_modal_${label}_${panelId}`)
      .setTitle(`🎫 Abrir ticket — ${label}`);

    const razonInput = new TextInputBuilder()
      .setCustomId('ticket_razon')
      .setLabel('¿Cuál es tu consulta o problema?')
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(1000)
      .setPlaceholder('Describí brevemente tu consulta...');

    modal.addComponents(new ActionRowBuilder().addComponents(razonInput));
    return interaction.showModal(modal);
  }

  // ── Botón: Cerrar ticket ──────────────────────────────────
  if (customId === 'ticket_close') {
    const config = db.getConfig(guild.id);
    if (!config) return interaction.reply({ content: '❌ Bot no configurado.', ephemeral: true });

    // Solo staff puede cerrar
    const isStaff = member.roles.cache.has(config.staffRoleId) ||
                    member.permissions.has(PermissionFlagsBits.Administrator);
    if (!isStaff) {
      return interaction.reply({ content: '❌ Solo el staff puede cerrar tickets.', ephemeral: true });
    }

    const ticketData = db.getTicket(guild.id, channel.id);
    await interaction.deferReply({ ephemeral: true });

    try {
      // Generar y enviar transcripción antes de cerrar
      const transcriptPath = await generateTranscript(channel, ticketData);
      const logsChannel    = guild.channels.cache.get(config.logsChannelId);

      if (logsChannel) {
        const logEmbed = new EmbedBuilder()
          .setTitle('📑 Ticket Cerrado')
          .setColor(0xED4245)
          .addFields(
            { name: 'Canal',     value: `#${channel.name}`,            inline: true },
            { name: 'Cerrado por', value: `${member.user.tag}`,         inline: true },
            { name: 'Usuario',   value: ticketData?.userName || 'N/A', inline: true },
          )
          .setTimestamp();

        await logsChannel.send({
          embeds: [logEmbed],
          files: [{ attachment: transcriptPath, name: `transcript-${channel.name}.html` }],
        });
      }

      // Notificar y eliminar canal tras 5 segundos
      await interaction.editReply({ content: '✅ Ticket cerrado. El canal se eliminará en 5 segundos.' });
      db.deleteTicket(guild.id, channel.id);
      setTimeout(() => channel.delete().catch(() => {}), 5000);

    } catch (err) {
      console.error('[ticket_close] Error:', err);
      await interaction.editReply({ content: '❌ Error al cerrar el ticket.' });
    }
    return;
  }

  // ── Botón: Reclamar ticket ────────────────────────────────
  if (customId === 'ticket_claim') {
    const config = db.getConfig(guild.id);
    const isStaff = member.roles.cache.has(config?.staffRoleId) ||
                    member.permissions.has(PermissionFlagsBits.Administrator);

    if (!isStaff) {
      return interaction.reply({ content: '❌ Solo el staff puede reclamar tickets.', ephemeral: true });
    }

    try {
      const staffName = member.displayName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const newName   = `reclamado-${staffName}`;

      await channel.setName(newName);

      const ticketData = db.getTicket(guild.id, channel.id);
      if (ticketData?.userId) {
        const ticketUser = await guild.members.fetch(ticketData.userId).catch(() => null);
        if (ticketUser) {
          const claimEmbed = new EmbedBuilder()
            .setColor(0xFEE75C)
            .setDescription(`👤 **${member.user.tag}** ha reclamado este ticket y lo atenderá en breve.`)
            .setTimestamp();
          await channel.send({ content: `${ticketUser}`, embeds: [claimEmbed] });
        }
      }

      await interaction.reply({ content: `✅ Ticket reclamado. Canal renombrado a \`${newName}\`.`, ephemeral: true });
    } catch (err) {
      console.error('[ticket_claim] Error:', err);
      await interaction.reply({ content: '❌ Error al reclamar el ticket. ¿Tengo permisos?', ephemeral: true });
    }
    return;
  }

  // ── Botón: Generar transcripción manualmente ──────────────
  if (customId === 'ticket_transcript') {
    const config = db.getConfig(guild.id);
    const isStaff = member.roles.cache.has(config?.staffRoleId) ||
                    member.permissions.has(PermissionFlagsBits.Administrator);

    if (!isStaff) {
      return interaction.reply({ content: '❌ Solo el staff puede generar transcripciones.', ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const ticketData     = db.getTicket(guild.id, channel.id);
      const transcriptPath = await generateTranscript(channel, ticketData);
      const logsChannel    = guild.channels.cache.get(config?.logsChannelId);

      if (logsChannel) {
        await logsChannel.send({
          content: `📑 Transcripción de \`#${channel.name}\` solicitada por ${member.user.tag}`,
          files: [{ attachment: transcriptPath, name: `transcript-${channel.name}.html` }],
        });
      }

      await interaction.editReply({ content: '✅ Transcripción enviada al canal de logs.' });
    } catch (err) {
      console.error('[ticket_transcript] Error:', err);
      await interaction.editReply({ content: '❌ Error al generar la transcripción.' });
    }
    return;
  }

  // ── Botón: Abrir formulario desde panel-form ──────────────
  // customId: form_open_<formId>
  if (customId.startsWith('form_open_')) {
    // El select menu ya maneja esto, pero por si acaso
    return interaction.reply({ content: '⚠️ Usá el menú desplegable para seleccionar un formulario.', ephemeral: true });
  }
}

module.exports = handleButton;
