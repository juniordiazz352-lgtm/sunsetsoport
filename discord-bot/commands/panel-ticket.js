// ============================================================
//  commands/panel-ticket.js — Crea el panel visual de tickets
// ============================================================
const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, ModalBuilder,
  TextInputBuilder, TextInputStyle, PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const db = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('panel-ticket')
    .setDescription('🎫 Crea un panel visual para abrir tickets')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt =>
      opt.setName('canal')
        .setDescription('Canal donde se enviará el panel (por defecto el actual)')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    ),

  async execute(interaction) {
    // Verificar configuración del bot
    const config = db.getConfig(interaction.guild.id);
    if (!config) {
      return interaction.reply({
        content: '❌ Primero configurá el bot con `/setup`.',
        ephemeral: true,
      });
    }

    // Mostrar modal para personalizar el panel
    const modal = new ModalBuilder()
      .setCustomId('panel_ticket_config')
      .setTitle('🎨 Configurar Panel de Tickets');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('panel_title')
          .setLabel('Título del panel')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(256)
          .setPlaceholder('🎫 Centro de Soporte')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('panel_desc')
          .setLabel('Descripción del panel')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(2000)
          .setPlaceholder('Seleccioná el tipo de ticket que necesitás...')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('panel_color')
          .setLabel('Color Hex del embed (ej: #5865F2)')
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setPlaceholder('#5865F2')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('panel_buttons')
          .setLabel('Botones: NombreA,EmojiA | NombreB,EmojiB | NombreC,EmojiC')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(300)
          .setPlaceholder('Soporte,🛠️ | Ventas,💰 | Otro,❓')
      ),
    );

    // Guardar canal destino para cuando se envíe el modal
    // Lo guardamos en memoria temporal usando el userId como clave
    const targetChannel = interaction.options.getChannel('canal') || interaction.channel;
    interaction.client._panelTargets = interaction.client._panelTargets || {};
    interaction.client._panelTargets[interaction.user.id] = targetChannel.id;

    await interaction.showModal(modal);

    // ── El modal se procesa en modalHandler_panelTicket ───────
    // Aquí solo mostramos el modal; la lógica de creación del panel
    // está en el collector de abajo, que escucha el submit.

    try {
      const submitted = await interaction.awaitModalSubmit({
        filter: i => i.customId === 'panel_ticket_config' && i.user.id === interaction.user.id,
        time: 120_000, // 2 minutos para completar el modal
      });

      // Extraer valores del modal
      const title      = submitted.fields.getTextInputValue('panel_title');
      const desc       = submitted.fields.getTextInputValue('panel_desc');
      const colorRaw   = submitted.fields.getTextInputValue('panel_color') || '#5865F2';
      const buttonsRaw = submitted.fields.getTextInputValue('panel_buttons');
      const hexColor   = /^#([0-9A-F]{3}){1,2}$/i.test(colorRaw) ? colorRaw : '#5865F2';

      // Parsear botones: "Nombre,Emoji | Nombre2,Emoji2"
      const buttonDefs = buttonsRaw
        .split('|')
        .map(b => b.trim())
        .filter(Boolean)
        .slice(0, 3) // Máximo 3 botones
        .map((b, idx) => {
          const [label = `Botón ${idx + 1}`, emoji = '🎫'] = b.split(',').map(s => s.trim());
          return { label, emoji };
        });

      // Colores alternativos para los botones
      const btnStyles = [ButtonStyle.Primary, ButtonStyle.Success, ButtonStyle.Danger];

      // Construir componentes de botones
      const row = new ActionRowBuilder();
      const panelId = Date.now().toString();

      for (let i = 0; i < buttonDefs.length; i++) {
        const { label, emoji } = buttonDefs[i];
        const slug = label.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || `btn${i}`;
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`ticket_open_${slug}_${panelId}`)
            .setLabel(label)
            .setEmoji(emoji)
            .setStyle(btnStyles[i] || ButtonStyle.Primary)
        );
      }

      // Embed del panel
      const panelEmbed = new EmbedBuilder()
        .setTitle(title)
        .setDescription(desc)
        .setColor(hexColor)
        .setFooter({ text: `${interaction.guild.name} • Sistema de Tickets` })
        .setTimestamp();

      // Enviar al canal objetivo
      const destChannel = interaction.guild.channels.cache.get(targetChannel.id);
      await destChannel.send({ embeds: [panelEmbed], components: [row] });

      await submitted.reply({
        content: `✅ Panel enviado a ${destChannel}.`,
        ephemeral: true,
      });

    } catch (err) {
      // Si el modal expiró (tiempo agotado) no pasa nada
      if (err.code === 'InteractionCollectorError') return;
      console.error('[/panel-ticket] Error:', err);
    }
  },
};
