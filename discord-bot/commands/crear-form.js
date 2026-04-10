// ============================================================
//  commands/crear-form.js — Crea un formulario personalizado
// ============================================================
const {
  SlashCommandBuilder, ModalBuilder, TextInputBuilder,
  TextInputStyle, ActionRowBuilder, PermissionFlagsBits,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('crear-form')
    .setDescription('📝 Crea un formulario personalizado para el panel de formularios')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    // Generar ID único para este formulario basado en timestamp
    const formId = `form_${Date.now()}`;

    const modal = new ModalBuilder()
      .setCustomId(`crear_form_data_${formId}`)
      .setTitle('📋 Crear Formulario');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('form_title')
          .setLabel('Título del formulario')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(100)
          .setPlaceholder('Solicitud de Rol, Reporte de Bug, etc.')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('form_cant')
          .setLabel('¿Cuántas preguntas tendrá? (1 a 5)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(1)
          .setPlaceholder('3')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('form_channel')
          .setLabel('ID del canal donde irán las respuestas')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder('123456789012345678')
      ),
    );

    await interaction.showModal(modal);

    // Escuchar el submit del modal de datos básicos
    try {
      const submitted = await interaction.awaitModalSubmit({
        filter: i => i.customId === `crear_form_data_${formId}` && i.user.id === interaction.user.id,
        time: 120_000,
      });

      const title     = submitted.fields.getTextInputValue('form_title');
      const cantStr   = submitted.fields.getTextInputValue('form_cant');
      const channelId = submitted.fields.getTextInputValue('form_channel').trim();
      const cant      = parseInt(cantStr);

      // Validaciones
      if (isNaN(cant) || cant < 1 || cant > 5) {
        return submitted.reply({
          content: '❌ La cantidad de preguntas debe ser un número entre **1 y 5**.',
          ephemeral: true,
        });
      }

      const targetCh = interaction.guild.channels.cache.get(channelId);
      if (!targetCh) {
        return submitted.reply({
          content: `❌ No encontré un canal con el ID \`${channelId}\`. Activá el Modo Desarrollador y copiá el ID del canal.`,
          ephemeral: true,
        });
      }

      // Segundo modal: definir las preguntas
      const qModal = new ModalBuilder()
        .setCustomId(`crear_form_questions_${formId}`)
        .setTitle(`❓ Preguntas — ${title.slice(0, 30)}`);

      for (let i = 0; i < cant; i++) {
        qModal.addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId(`question_${i}`)
              .setLabel(`Pregunta ${i + 1}`)
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMaxLength(100)
              .setPlaceholder(`Escribí la pregunta ${i + 1} acá...`)
          )
        );
      }

      // Guardar datos temporales antes de abrir el segundo modal
      const db = require('../utils/database');
      db.setForm(interaction.guild.id, `TEMP_${formId}`, {
        title,
        cant,
        responseChannelId: channelId,
        questions: [],
      });

      await submitted.showModal(qModal);

      // Escuchar el submit con las preguntas
      const qSubmitted = await interaction.awaitModalSubmit({
        filter: i => i.customId === `crear_form_questions_${formId}` && i.user.id === interaction.user.id,
        time: 120_000,
      });

      const questions = [];
      for (let i = 0; i < cant; i++) {
        questions.push(qSubmitted.fields.getTextInputValue(`question_${i}`));
      }

      // Guardar formulario final
      db.setForm(interaction.guild.id, formId, {
        title,
        questions,
        responseChannelId: channelId,
      });

      // Limpiar temporal
      const allForms = db.getForms(interaction.guild.id);
      delete allForms[`TEMP_${formId}`];

      await qSubmitted.reply({
        content: `✅ Formulario **${title}** creado con **${cant}** pregunta(s).\n📨 Las respuestas irán a ${targetCh}.\n\nAhora usá \`/panel-form\` para publicarlo.`,
        ephemeral: true,
      });

    } catch (err) {
      if (err.code === 'InteractionCollectorError') return; // Tiempo expirado
      console.error('[/crear-form] Error:', err);
    }
  },
};
