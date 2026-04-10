// ============================================================
//  commands/setup.js — Configura la infraestructura del bot
// ============================================================
const {
  SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const db = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('⚙️ Configura el bot de soporte para este servidor')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt =>
      opt.setName('canal_logs')
        .setDescription('Canal donde se enviarán las transcripciones y logs')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addRoleOption(opt =>
      opt.setName('rol_staff')
        .setDescription('Rol que puede gestionar los tickets')
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('categoria_tickets')
        .setDescription('ID de la categoría donde se abrirán los canales de tickets')
        .setRequired(true)
    ),

  async execute(interaction) {
    const logsChannel = interaction.options.getChannel('canal_logs');
    const staffRole   = interaction.options.getRole('rol_staff');
    const categoryId  = interaction.options.getString('categoria_tickets');

    // Validar que la categoría existe
    const category = interaction.guild.channels.cache.get(categoryId);
    if (!category || category.type !== ChannelType.GuildCategory) {
      return interaction.reply({
        content: `❌ No encontré una categoría con el ID \`${categoryId}\`. Copiá el ID desde Discord (botón derecho → Copiar ID, con Modo Desarrollador activado).`,
        ephemeral: true,
      });
    }

    try {
      // Guardar configuración en base de datos
      db.setConfig(interaction.guild.id, {
        logsChannelId: logsChannel.id,
        staffRoleId:   staffRole.id,
        categoryId:    category.id,
        configuredBy:  interaction.user.tag,
        configuredAt:  Date.now(),
      });

      const embed = new EmbedBuilder()
        .setTitle('✅ Configuración guardada correctamente')
        .setColor(0x57F287)
        .addFields(
          { name: '📋 Canal de logs',      value: `${logsChannel}`,     inline: true },
          { name: '👮 Rol de staff',        value: `${staffRole}`,       inline: true },
          { name: '📁 Categoría tickets',   value: `${category.name}`,   inline: true },
          { name: '🆔 ID de categoría',     value: `\`${category.id}\``, inline: true },
        )
        .setFooter({ text: `Configurado por ${interaction.user.tag}` })
        .setTimestamp();

      await interaction.reply({ embeds: [embed], ephemeral: true });

    } catch (err) {
      console.error('[/setup] Error:', err);
      await interaction.reply({ content: '❌ Error al guardar la configuración.', ephemeral: true });
    }
  },
};
