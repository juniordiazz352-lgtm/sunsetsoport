// ============================================================
//  utils/autoClose.js — Sistema de auto-cierre de tickets inactivos
//  Revisa cada 5 minutos si algún ticket lleva +24hs sin mensajes
// ============================================================
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('./database');
const { generateTranscript } = require('./transcript');

// Tiempo de inactividad antes de cerrar (en ms)
const INACTIVITY_TIME = 24 * 60 * 60 * 1000; // 24 horas
const WARNING_TIME    = 20 * 60 * 60 * 1000;  // Avisar a las 20hs
const CHECK_INTERVAL  =  5 * 60 * 1000;        // Revisar cada 5 minutos

// Map para rastrear qué tickets ya recibieron advertencia
const warnedTickets = new Set();

/**
 * Inicia el sistema de auto-cierre
 * @param {Client} client - Cliente de Discord
 */
function startAutoClose(client) {
  console.log('[AutoClose] Sistema iniciado ✅');

  setInterval(async () => {
    try {
      await checkInactiveTickets(client);
    } catch (err) {
      console.error('[AutoClose] Error en ciclo de revisión:', err);
    }
  }, CHECK_INTERVAL);
}

async function checkInactiveTickets(client) {
  // Recorrer todos los servidores donde está el bot
  for (const [guildId, guild] of client.guilds.cache) {
    const config = db.getConfig(guildId);
    if (!config) continue;

    const allData  = require('./database');
    const tickets  = getActiveTickets(guildId);

    for (const [channelId, ticketData] of Object.entries(tickets)) {
      const channel = guild.channels.cache.get(channelId);
      if (!channel) {
        // Canal ya no existe, limpiar DB
        db.deleteTicket(guildId, channelId);
        continue;
      }

      try {
        // Obtener el último mensaje del canal
        const messages   = await channel.messages.fetch({ limit: 1 });
        const lastMsg    = messages.first();
        const lastTime   = lastMsg ? lastMsg.createdTimestamp : (ticketData.openedAt || Date.now());
        const inactiveMs = Date.now() - lastTime;

        // ── Advertencia a las 20hs ────────────────────────────
        if (inactiveMs >= WARNING_TIME && !warnedTickets.has(channelId)) {
          warnedTickets.add(channelId);

          const warnEmbed = new EmbedBuilder()
            .setTitle('⚠️ Ticket por cerrarse por inactividad')
            .setDescription(
              `Este ticket lleva más de **20 horas** sin actividad.\n\n` +
              `Se cerrará automáticamente en **4 horas** si no hay respuesta.\n` +
              `Si todavía necesitás ayuda, escribí un mensaje.`
            )
            .setColor(0xFEE75C)
            .setTimestamp();

          const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId('ticket_close')
              .setLabel('🔒 Cerrar ahora')
              .setStyle(ButtonStyle.Danger),
          );

          const ticketUser = ticketData.userId
            ? `<@${ticketData.userId}>`
            : '';

          await channel.send({ content: ticketUser, embeds: [warnEmbed], components: [row] });
        }

        // ── Auto-cierre a las 24hs ────────────────────────────
        if (inactiveMs >= INACTIVITY_TIME) {
          await autoCloseTicket(client, guild, channel, ticketData, config);
          warnedTickets.delete(channelId);
        }

      } catch (err) {
        console.error(`[AutoClose] Error revisando canal ${channelId}:`, err);
      }
    }
  }
}

async function autoCloseTicket(client, guild, channel, ticketData, config) {
  try {
    const closeEmbed = new EmbedBuilder()
      .setTitle('🔒 Ticket cerrado por inactividad')
      .setDescription('Este ticket fue cerrado automáticamente por **24 horas** de inactividad.')
      .setColor(0xED4245)
      .setTimestamp();

    await channel.send({ embeds: [closeEmbed] });

    // Generar transcripción
    const transcriptPath = await generateTranscript(channel, ticketData);
    const logsChannel    = guild.channels.cache.get(config.logsChannelId);

    if (logsChannel) {
      const logEmbed = new EmbedBuilder()
        .setTitle('📑 Ticket Auto-cerrado')
        .setColor(0xED4245)
        .addFields(
          { name: 'Canal',   value: `#${channel.name}`,            inline: true },
          { name: 'Motivo',  value: 'Inactividad (24hs)',           inline: true },
          { name: 'Usuario', value: ticketData?.userName || 'N/A',  inline: true },
        )
        .setTimestamp();

      await logsChannel.send({
        embeds: [logEmbed],
        files: [{ attachment: transcriptPath, name: `transcript-${channel.name}.html` }],
      });
    }

    db.deleteTicket(guild.id, channel.id);
    setTimeout(() => channel.delete().catch(() => {}), 3000);

  } catch (err) {
    console.error('[AutoClose] Error cerrando ticket:', err);
  }
}

// Helper para obtener tickets activos de un servidor
function getActiveTickets(guildId) {
  const fs   = require('fs');
  const path = require('path');
  const file = path.join(__dirname, '..', 'data', 'tickets.json');
  if (!fs.existsSync(file)) return {};
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return data[guildId]?.list || {};
  } catch { return {}; }
}

module.exports = { startAutoClose };
