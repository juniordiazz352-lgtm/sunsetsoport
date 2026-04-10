// ============================================================
//  commands/reputacion.js — Ver reputación del staff
// ============================================================
const {
  SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits,
} = require('discord.js');
const { getReputation, getTopStaff, toStars } = require('../utils/reputation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reputacion')
    .setDescription('⭐ Sistema de reputación del staff')
    .addSubcommand(sub => sub
      .setName('ver')
      .setDescription('Ver la reputación de un miembro del staff')
      .addUserOption(opt => opt.setName('staff').setDescription('Miembro del staff').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('top')
      .setDescription('Ver el ranking de reputación del staff')
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'ver') {
      const staff = interaction.options.getUser('staff');
      const rep   = getReputation(interaction.guild.id, staff.id);

      if (!rep || rep.count === 0) {
        return interaction.reply({
          content: `⭐ **${staff.tag}** aún no tiene calificaciones.`,
          ephemeral: true,
        });
      }

      const avg      = (rep.total / rep.count).toFixed(1);
      const lastFive = rep.ratings.slice(-5).reverse();

      const embed = new EmbedBuilder()
        .setTitle(`⭐ Reputación de ${staff.tag}`)
        .setThumbnail(staff.displayAvatarURL())
        .setColor(0xFEE75C)
        .addFields(
          { name: '⭐ Promedio',      value: `${toStars(Math.round(avg))} (${avg}/5)`, inline: true },
          { name: '📊 Calificaciones', value: `${rep.count}`,                           inline: true },
        )
        .setTimestamp();

      if (lastFive.length > 0) {
        const recentList = lastFive.map(r =>
          `${toStars(r.rating)}${r.comment ? ` — *"${r.comment}"*` : ''}`
        ).join('\n');
        embed.addFields({ name: '🕐 Últimas calificaciones', value: recentList });
      }

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'top') {
      const top = getTopStaff(interaction.guild.id, 10);

      if (top.length === 0) {
        return interaction.reply({
          content: '⭐ Todavía no hay calificaciones en este servidor.',
          ephemeral: true,
        });
      }

      const medals  = ['🥇', '🥈', '🥉'];
      const topList = top.map((entry, i) => {
        const medal = medals[i] || `**${i + 1}.**`;
        return `${medal} <@${entry.staffId}> — ${toStars(Math.round(entry.avg))} **${entry.avg}**/5 (${entry.count} reviews)`;
      }).join('\n');

      const embed = new EmbedBuilder()
        .setTitle('🏆 Top Staff por Reputación')
        .setDescription(topList)
        .setColor(0xFEE75C)
        .setFooter({ text: `${interaction.guild.name} • Sistema de Reputación` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }
  },
};
