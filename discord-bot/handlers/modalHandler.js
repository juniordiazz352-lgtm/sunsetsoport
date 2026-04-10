// ============================================================
//  handlers/modalHandler.js — Maneja el envío de todos los modales
// ============================================================
const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  PermissionsBitField,
} = require('discord.js');
const db = require('../utils/database');

async function handleModal(interaction, client) {
  const { customId, guild, member } = interaction;

  // ── Modal: Embed de anuncio (!embed) ──────────────────────
  if (customId === 'embed_announce_modal') {
    const title = interaction.fields.getTextInputValue('embed_title');
    const desc  = interaction.fields.getTextInputValue('embed_desc');
    const color = interaction.fields.getTextInputValue('embed_color') || '#5865F2';

    // Validar color hex
    const hexColor = /^#([0-9A-F]{3}){1,2}$/i.test(color) ? color : '#5865F2';

    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(desc)
      .setColor(hexColor)
      .setFooter({
        text: `Anuncio creado por ${member.user.tag}`,
        iconURL: member.user.displayAvatarURL(),
      })
      .setTimestamp(); // ← Muestra la fecha de creación

    try {
      // Enviar al canal actual y borrar el mensaje del botón
      await interaction.channel.send({ embeds: [embed] });
      // Borrar el mensaje original con el botón si existe
      if (interaction.message) {
        await interaction.message.delete().catch(() => {});
      }
      await interaction.reply({ content: '✅ Anuncio enviado.', ephemeral: true });
    } catch (err) {
      console.error('[embed_modal] Error:', err);
      await interaction.reply({ content: '❌ Error al enviar el embed.', ephemeral: true });
    }
    return;
  }

  // ── Modal: Apertura de ticket ─────────────────────────────
  // customId: ticket_modal_<label>_<panelId>
  if (customId.startsWith('ticket_modal_')) {
    const parts    = customId.split('_');
    const category = parts[2] || 'soporte'; // label/categoría del botón
    const razon    = interaction.fields.getTextInputValue('ticket_razon');
    const config   = db.getConfig(guild.id);

    if (!config) {
      return interaction.reply({ content: '❌ El bot no está configurado. Pedile a un admin que use `/setup`.', ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      // Obtener número de ticket correlativo
      const numero = db.incrementTicketCounter(guild.id);
      const channelName = `${category}-${numero}`;

      // Permisos del canal: solo el usuario y el staff pueden verlo
      const permOverwrites = [
        {
          id: guild.id, // @everyone: sin acceso
          deny: [PermissionsBitField.Flags.ViewChannel],
        },
        {
          id: member.id, // El usuario: puede ver y escribir
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ReadMessageHistory,
          ],
        },
        {
          id: config.staffRoleId, // Staff: acceso completo
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ReadMessageHistory,
            PermissionsBitField.Flags.ManageMessages,
          ],
        },
        {
          id: client.user.id, // El bot: acceso completo
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ManageChannels,
            PermissionsBitField.Flags.ReadMessageHistory,
          ],
        },
      ];

      // Crear el canal dentro de la categoría configurada
      const ticketChannel = await guild.channels.create({
        name: channelName,
        parent: config.categoryId,
        permissionOverwrites: permOverwrites,
      });

      // Guardar datos del ticket en base de datos
      db.saveTicket(guild.id, ticketChannel.id, {
        userId:   member.id,
        userName: member.user.tag,
        category,
        razon,
        numero,
        openedAt: Date.now(),
      });

      // ── Embed de bienvenida dentro del ticket ──────────────
      const welcomeEmbed = new EmbedBuilder()
        .setTitle(`🎫 Ticket de ${category.charAt(0).toUpperCase() + category.slice(1)}`)
        .setDescription(
          `Hola ${member}, has abierto un ticket de **${category}**.\n\n` +
          `📝 **Tu consulta:**\n${razon}\n\n` +
          `Un miembro del staff te atenderá pronto. Por favor tené paciencia.`
        )
        .setColor(0x57F287)
        .addFields({ name: '📋 Ticket #', value: `${numero}`, inline: true })
        .setFooter({ text: 'Para cerrar el ticket usá el botón de abajo.' })
        .setTimestamp();

      // Botones de acción dentro del ticket
      const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('ticket_close')
          .setLabel('🔒 Cerrar')
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId('ticket_claim')
          .setLabel('👤 Reclamar')
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('ticket_transcript')
          .setLabel('📑 Transcripción')
          .setStyle(ButtonStyle.Primary),
      );

      await ticketChannel.send({
        content: `${member} | <@&${config.staffRoleId}>`,
        embeds: [welcomeEmbed],
        components: [actionRow],
      });

      await interaction.editReply({
        content: `✅ Tu ticket fue creado: ${ticketChannel}`,
      });

    } catch (err) {
      console.error('[ticket_modal] Error:', err);
      await interaction.editReply({ content: '❌ No pude crear el ticket. ¿El bot tiene permisos de administrador?' });
    }
    return;
  }

  // ── Modal: Respuesta de formulario personalizado ──────────
  // customId: form_submit_<formId>
  if (customId.startsWith('form_submit_')) {
    const formId   = customId.replace('form_submit_', '');
    const forms    = db.getForms(guild.id);
    const formData = forms[formId];

    if (!formData) {
      return interaction.reply({ content: '❌ Formulario no encontrado.', ephemeral: true });
    }

    // Construir embed con las respuestas
    const respEmbed = new EmbedBuilder()
      .setTitle(`📋 Nueva respuesta — ${formData.title}`)
      .setColor(0x5865F2)
      .setFooter({ text: `Respondido por ${member.user.tag}` })
      .setTimestamp();

    // Agregar cada respuesta como field
    for (let i = 0; i < formData.questions.length; i++) {
      const answer = interaction.fields.getTextInputValue(`form_q_${i}`).trim() || '*Sin respuesta*';
      respEmbed.addFields({ name: formData.questions[i], value: answer });
    }

    try {
      // Enviar al canal de respuestas configurado para este formulario
      const respChannel = guild.channels.cache.get(formData.responseChannelId);
      if (respChannel) {
        await respChannel.send({ embeds: [respEmbed] });
      } else {
        console.warn(`[form_submit] Canal de respuestas no encontrado: ${formData.responseChannelId}`);
      }
      await interaction.reply({ content: '✅ Tu formulario fue enviado correctamente. ¡Gracias!', ephemeral: true });
    } catch (err) {
      console.error('[form_submit] Error:', err);
      await interaction.reply({ content: '❌ Error al enviar el formulario.', ephemeral: true });
    }
    return;
  }

  // ── Modal: Crear formulario (/crear-form paso 2) ──────────
  if (customId.startsWith('crear_form_data_')) {
    const formId    = customId.replace('crear_form_data_', '');
    const title     = interaction.fields.getTextInputValue('form_title');
    const cantStr   = interaction.fields.getTextInputValue('form_cant');
    const channelId = interaction.fields.getTextInputValue('form_channel');
    const cant      = parseInt(cantStr) || 1;

    if (cant < 1 || cant > 5) {
      return interaction.reply({ content: '❌ La cantidad de preguntas debe ser entre 1 y 5.', ephemeral: true });
    }

    // Guardar datos parciales para el siguiente paso (preguntas)
    db.setForm(guild.id, `TEMP_${formId}`, {
      title,
      cant,
      responseChannelId: channelId,
      questions: [],
    });

    // Ahora abrir modal para definir las preguntas
    const modal = new ModalBuilder()
      .setCustomId(`crear_form_questions_${formId}`)
      .setTitle(`❓ Preguntas — ${title}`);

    for (let i = 0; i < cant; i++) {
      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId(`question_${i}`)
            .setLabel(`Pregunta ${i + 1}`)
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(100)
        )
      );
    }

    return interaction.showModal(modal);
  }

  // ── Modal: Guardar preguntas del formulario ───────────────
  if (customId.startsWith('crear_form_questions_')) {
    const formId   = customId.replace('crear_form_questions_', '');
    const tempData = db.getForms(guild.id)[`TEMP_${formId}`];

    if (!tempData) {
      return interaction.reply({ content: '❌ Sesión expirada. Volvé a usar `/crear-form`.', ephemeral: true });
    }

    const questions = [];
    for (let i = 0; i < tempData.cant; i++) {
      questions.push(interaction.fields.getTextInputValue(`question_${i}`));
    }

    // Guardar formulario final
    db.setForm(guild.id, formId, {
      title:             tempData.title,
      questions,
      responseChannelId: tempData.responseChannelId,
    });

    // Eliminar temporal
    const allForms = db.getForms(guild.id);
    delete allForms[`TEMP_${formId}`];

    await interaction.reply({
      content: `✅ Formulario **${tempData.title}** creado con ${questions.length} pregunta(s). Ahora podés agregarlo a un panel con \`/panel-form\`.`,
      ephemeral: true,
    });
    return;
  }
}

// Necesitamos TextInputBuilder aquí también
const { TextInputBuilder, TextInputStyle } = require('discord.js');

module.exports = handleModal;
