// ============================================================
//  handlers/buttonHandler.js — Maneja todos los botones
// ============================================================
const {
  ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, EmbedBuilder, PermissionFlagsBits,
  ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
} = require('discord.js');
const db                      = require('../utils/database');
const { generateTranscript }  = require('../utils/transcript');
const { saveRating, toStars } = require('../utils/reputation');

async function handleButton(interaction, client) {
  const { customId, guild, member, channel } = interaction;

  // ── !embed: Abrir modal de anuncio ───────────────────────
  if (customId === 'open_embed_modal') {
    const modal = new ModalBuilder()
      .setCustomId('embed_announce_modal')
      .setTitle('📢 Crear Embed de Anuncio');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('embed_title').setLabel('Título del anuncio')
          .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(256)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('embed_desc').setLabel('Descripción / contenido')
          .setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('embed_color').setLabel('Color Hex (ej: #FF5733) — opcional')
          .setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder('#5865F2')
      ),
    );
    return interaction.showModal(modal);
  }

  // ── Panel de tickets: abrir modal previo ─────────────────
  if (customId.startsWith('ticket_open_')) {
    const parts   = customId.split('_');
    const label   = parts[2] || 'soporte';
    const panelId = parts[3] || '0';
    const modal   = new ModalBuilder()
      .setCustomId(`ticket_modal_${label}_${panelId}`)
      .setTitle(`🎫 Abrir ticket — ${label}`);
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('ticket_razon')
          .setLabel('¿Cuál es tu consulta o problema?')
          .setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000)
          .setPlaceholder('Describí brevemente tu consulta...')
      )
    );
    return interaction.showModal(modal);
  }

  // ── Cerrar ticket ─────────────────────────────────────────
  if (customId === 'ticket_close') {
    const config = db.getConfig(guild.id);
    if (!config) return interaction.reply({ content: '❌ Bot no configurado.', ephemeral: true });

    const isStaff = member.roles.cache.has(config.staffRoleId) ||
                    member.permissions.has(PermissionFlagsBits.Administrator);
    if (!isStaff) return interaction.reply({ content: '❌ Solo el staff puede cerrar tickets.', ephemeral: true });

    const ticketData = db.getTicket(guild.id, channel.id);
    await interaction.deferReply({ ephemeral: true });

    try {
      // Generar transcripción y enviar a logs
      const transcriptPath = await generateTranscript(channel, ticketData);
      const logsChannel    = guild.channels.cache.get(config.logsChannelId);

      if (logsChannel) {
        const logEmbed = new EmbedBuilder()
          .setTitle('📑 Ticket Cerrado').setColor(0xED4245)
          .addFields(
            { name: 'Canal',       value: `#${channel.name}`,           inline: true },
            { name: 'Cerrado por', value: member.user.tag,               inline: true },
            { name: 'Usuario',     value: ticketData?.userName || 'N/A', inline: true },
          ).setTimestamp();
        await logsChannel.send({
          embeds: [logEmbed],
          files: [{ attachment: transcriptPath, name: `transcript-${channel.name}.html` }],
        });
      }

      // ── Encuesta de satisfacción al usuario ────────────────
      if (ticketData?.userId) {
        const ticketUser = await guild.members.fetch(ticketData.userId).catch(() => null);
        if (ticketUser) {
          const ratingEmbed = new EmbedBuilder()
            .setTitle('⭐ ¿Cómo fue tu experiencia?')
            .setDescription(
              `Tu ticket **#${ticketData.numero}** fue cerrado por el staff.\n` +
              `Calificá la atención que recibiste para ayudarnos a mejorar:`
            )
            .setColor(0xFEE75C)
            .setFooter({ text: 'Tu opinión es importante para nosotros 💙' });

          const ratingSelect = new StringSelectMenuBuilder()
            .setCustomId(`rate_ticket_${member.id}`)
            .setPlaceholder('⭐ Seleccioná tu calificación...')
            .addOptions(
              new StringSelectMenuOptionBuilder().setLabel('⭐ 1 — Muy mala').setValue('1').setEmoji('😠'),
              new StringSelectMenuOptionBuilder().setLabel('⭐⭐ 2 — Mala').setValue('2').setEmoji('😞'),
              new StringSelectMenuOptionBuilder().setLabel('⭐⭐⭐ 3 — Regular').setValue('3').setEmoji('😐'),
              new StringSelectMenuOptionBuilder().setLabel('⭐⭐⭐⭐ 4 — Buena').setValue('4').setEmoji('😊'),
              new StringSelectMenuOptionBuilder().setLabel('⭐⭐⭐⭐⭐ 5 — Excelente').setValue('5').setEmoji('🤩'),
            );

          const ratingRow = new ActionRowBuilder().addComponents(ratingSelect);

          try {
            await ticketUser.send({ embeds: [ratingEmbed], components: [ratingRow] });
          } catch {
            // DMs cerrados → mandar en el canal antes de borrar
            await channel.send({ content: `${ticketUser}`, embeds: [ratingEmbed], components: [ratingRow] });
          }
        }
      }

      await interaction.editReply({ content: '✅ Ticket cerrado. El canal se eliminará en 5 segundos.' });
      db.deleteTicket(guild.id, channel.id);
      setTimeout(() => channel.delete().catch(() => {}), 5000);

    } catch (err) {
      console.error('[ticket_close] Error:', err);
      await interaction.editReply({ content: '❌ Error al cerrar el ticket.' });
    }
    return;
  }

  // ── Reclamar ticket ───────────────────────────────────────
  if (customId === 'ticket_claim') {
    const config  = db.getConfig(guild.id);
    const isStaff = member.roles.cache.has(config?.staffRoleId) ||
                    member.permissions.has(PermissionFlagsBits.Administrator);
    if (!isStaff) return interaction.reply({ content: '❌ Solo el staff puede reclamar tickets.', ephemeral: true });

    try {
      const staffName = member.displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15);
      await channel.setName(`reclamado-${staffName}`);

      const ticketData = db.getTicket(guild.id, channel.id);
      if (ticketData?.userId) {
        const ticketUser = await guild.members.fetch(ticketData.userId).catch(() => null);
        if (ticketUser) {
          const claimEmbed = new EmbedBuilder()
            .setColor(0xFEE75C)
            .setDescription(`👤 **${member.user.tag}** ha reclamado este ticket y te atenderá en breve.`)
            .setTimestamp();
          await channel.send({ content: `${ticketUser}`, embeds: [claimEmbed] });
        }
      }
      await interaction.reply({ content: `✅ Ticket reclamado correctamente.`, ephemeral: true });
    } catch (err) {
      console.error('[ticket_claim] Error:', err);
      await interaction.reply({ content: '❌ Error al reclamar. ¿Tengo permisos?', ephemeral: true });
    }
    return;
  }

  // ── Transcripción manual ──────────────────────────────────
  if (customId === 'ticket_transcript') {
    const config  = db.getConfig(guild.id);
    const isStaff = member.roles.cache.has(config?.staffRoleId) ||
                    member.permissions.has(PermissionFlagsBits.Administrator);
    if (!isStaff) return interaction.reply({ content: '❌ Solo el staff puede generar transcripciones.', ephemeral: true });

    await interaction.deferReply({ ephemeral: true });
    try {
      const ticketData     = db.getTicket(guild.id, channel.id);
      const transcriptPath = await generateTranscript(channel, ticketData);
      const logsChannel    = guild.channels.cache.get(config?.logsChannelId);
      if (logsChannel) {
        await logsChannel.send({
          content: `📑 Transcripción de \`#${channel.name}\` por ${member.user.tag}`,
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

  // ── Limpiar warns (desde /mod historial) ─────────────────
  if (customId.startsWith('clear_warns_')) {
    const targetId = customId.replace('clear_warns_', '');
    const fs   = require('fs');
    const path = require('path');
    const file = path.join(__dirname, '..', 'data', 'warns.json');
    try {
      if (fs.existsSync(file)) {
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (data[guild.id]?.[targetId]) {
          delete data[guild.id][targetId];
          fs.writeFileSync(file, JSON.stringify(data, null, 2));
        }
      }
      await interaction.update({ content: '✅ Advertencias eliminadas correctamente.', embeds: [], components: [] });
    } catch (err) {
      console.error('[clear_warns] Error:', err);
      await interaction.reply({ content: '❌ Error al limpiar advertencias.', ephemeral: true });
    }
    return;
  }

  // ── Cancelar acción de mod ────────────────────────────────
  if (customId === 'mod_cancel') {
    return interaction.update({ content: '❌ Acción cancelada.', embeds: [], components: [] });
  }
}

module.exports = handleButton;
