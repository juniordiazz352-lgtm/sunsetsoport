// ============================================================
//  commands/panel-form.js — Publica un panel con menú de formularios
// ============================================================
const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  PermissionFlagsBits, ChannelType,
} = require('discord.js');
const db = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('panel-form')
    .setDescription('📋 Publica un panel con menú desplegable de formularios')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt =>
      opt.setName('canal')
        .setDescription('Canal donde se enviará el panel (por defecto el actual)')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName('titulo')
        .setDescription('Título del panel de formularios')
        .setRequired(false)
        .setMaxLength(256)
    )
    .addStringOption(opt =>
      opt.setName('descripcion')
        .setDescription('Descripción del panel')
        .setRequired(false)
        .setMaxLength(1000)
    ),

  async execute(interaction) {
    const forms       = db.getForms(interaction.guild.id);
    const targetCh    = interaction.options.getChannel('canal') || interaction.channel;
    const titulo      = interaction.options.getString('titulo') || '📋 Centro de Formularios';
    const descripcion = interaction.options.getString('descripcion') ||
                        'Seleccioná el formulario que querés completar en el menú de abajo.';

    // Filtrar formularios válidos (no temporales)
    const validForms = Object.entries(forms).filter(
      ([id, data]) => !id.startsWith('TEMP_') && data?.title && data?.questions?.length
    );

    if (validForms.length === 0) {
      return interaction.reply({
        content: '❌ No hay formularios creados. Usá `/crear-form` para crear uno primero.',
        ephemeral: true,
      });
    }

    // Construir opciones del select menu (máx 25 por Discord)
    const options = validForms.slice(0, 25).map(([id, data]) =>
      new StringSelectMenuOptionBuilder()
        .setLabel(data.title.slice(0, 100))
        .setValue(id)
        .setDescription(`${data.questions.length} pregunta(s)`.slice(0, 100))
        .setEmoji('📄')
    );

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('form_panel_select')
      .setPlaceholder('📋 Seleccioná un formulario...')
      .addOptions(options);

    const row = new ActionRowBuilder().addComponents(selectMenu);

    const embed = new EmbedBuilder()
      .setTitle(titulo)
      .setDescription(descripcion)
      .setColor(0x5865F2)
      .addFields({
        name: '📝 Formularios disponibles',
        value: validForms.map(([, d]) => `• ${d.title}`).join('\n').slice(0, 1024),
      })
      .setFooter({ text: `${interaction.guild.name} • Formularios` })
      .setTimestamp();

    try {
      const destChannel = interaction.guild.channels.cache.get(targetCh.id);
      await destChannel.send({ embeds: [embed], components: [row] });
      await interaction.reply({
        content: `✅ Panel de formularios publicado en ${destChannel}.`,
        ephemeral: true,
      });
    } catch (err) {
      console.error('[/panel-form] Error:', err);
      await interaction.reply({
        content: '❌ No pude enviar el panel. ¿Tengo permisos en ese canal?',
        ephemeral: true,
      });
    }
  },
};
