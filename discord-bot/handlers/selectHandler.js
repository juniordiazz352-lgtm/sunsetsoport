// ============================================================
//  handlers/selectHandler.js — Maneja los Select Menus
// ============================================================
const {
  ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder,
} = require('discord.js');
const db = require('../utils/database');

async function handleSelect(interaction, client) {
  const { customId, guild, values } = interaction;

  // ── Select Menu: Panel de formularios ────────────────────
  // customId: form_panel_select
  if (customId === 'form_panel_select') {
    const formId   = values[0]; // ID del formulario elegido
    const forms    = db.getForms(guild.id);
    const formData = forms[formId];

    if (!formData) {
      return interaction.reply({ content: '❌ Formulario no encontrado.', ephemeral: true });
    }

    // Abrir el modal con las preguntas del formulario elegido
    const modal = new ModalBuilder()
      .setCustomId(`form_submit_${formId}`)
      .setTitle(`📋 ${formData.title}`);

    // Agregar una input por cada pregunta (máx 5 por limitación de Discord)
    const maxQ = Math.min(formData.questions.length, 5);
    for (let i = 0; i < maxQ; i++) {
      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId(`form_q_${i}`)
            .setLabel(formData.questions[i].slice(0, 45)) // Discord tiene límite de 45 chars
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(false)
            .setMaxLength(500)
        )
      );
    }

    return interaction.showModal(modal);
  }
}

module.exports = handleSelect;
