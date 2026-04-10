// ============================================================
//  handlers/selectHandler.js — Maneja los Select Menus
//  Incluye: panel de formularios + sistema de ratings
// ============================================================
const {
  ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, EmbedBuilder,
} = require('discord.js');
const db                       = require('../utils/database');
const { saveRating, toStars }  = require('../utils/reputation');

async function handleSelect(interaction, client) {
  const { customId, guild, values, member } = interaction;

  // ── Select Menu: Panel de formularios ────────────────────
  if (customId === 'form_panel_select') {
    const formId   = values[0];
    const forms    = db.getForms(guild.id);
    const formData = forms[formId];

    if (!formData) {
      return interaction.reply({ content: '❌ Formulario no encontrado.', ephemeral: true });
    }

    const modal = new ModalBuilder()
      .setCustomId(`form_submit_${formId}`)
      .setTitle(`📋 ${formData.title}`);

    const maxQ = Math.min(formData.questions.length, 5);
    for (let i = 0; i < maxQ; i++) {
      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId(`form_q_${i}`)
            .setLabel(formData.questions[i].slice(0, 45))
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(false)
            .setMaxLength(500)
        )
      );
    }

    return interaction.showModal(modal);
  }

  // ── Select Menu: Rating de ticket ─────────────────────────
  // customId: rate_ticket_<staffId>
  if (customId.startsWith('rate_ticket_')) {
    const staffId = customId.replace('rate_ticket_', '');
    const rating  = parseInt(values[0]);

    // Guardar en el sistema de reputación
    // Nota: guild puede ser null si el select llega por DM
    const guildId = guild?.id || interaction.guildId;

    // Intentar obtener el guild si la interacción es por DM
    let targetGuild = guild;
    if (!targetGuild) {
      // Buscar el guild en la caché del cliente
      targetGuild = client.guilds.cache.first(); // fallback simple
    }

    if (!guildId) {
      return interaction.update({
        content: '❌ No se pudo identificar el servidor.',
        components: [],
      });
    }

    saveRating(guildId, staffId, rating);

    const stars = toStars(rating);
    const messages = {
      1: 'Lamentamos que tu experiencia no haya sido buena. Lo tendremos en cuenta.',
      2: 'Gracias por tu feedback. Trabajaremos para mejorar.',
      3: 'Gracias por calificarnos. Seguimos mejorando.',
      4: 'Nos alegra que hayas tenido una buena experiencia.',
      5: '¡Genial! Nos alegra mucho que hayas quedado satisfecho. 🎉',
    };

    const thanksEmbed = new EmbedBuilder()
      .setTitle(`${stars} Calificación enviada`)
      .setDescription(messages[rating] || 'Gracias por tu opinión.')
      .setColor(rating >= 4 ? 0x57F287 : rating >= 3 ? 0xFEE75C : 0xED4245)
      .setFooter({ text: 'Tu opinión ayuda a mejorar el soporte 💙' })
      .setTimestamp();

    return interaction.update({ embeds: [thanksEmbed], components: [] });
  }
}

module.exports = handleSelect;
