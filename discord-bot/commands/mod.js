// ============================================================
//  commands/mod.js — Sistema de moderación completo
//  Comandos: /ban /kick /warn /mute /unwarn /historial
// ============================================================
const {
  SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
} = require('discord.js');
const fs   = require('fs');
const path = require('path');

// ── Helpers de persistencia de warns ─────────────────────────
const WARNS_FILE = path.join(__dirname, '..', 'data', 'warns.json');

function readWarns() {
  if (!fs.existsSync(WARNS_FILE)) return {};
  try { return JSON.parse(fs.readFileSync(WARNS_FILE, 'utf8')); } catch { return {}; }
}

function writeWarns(data) {
  fs.writeFileSync(WARNS_FILE, JSON.stringify(data, null, 2));
}

function addWarn(guildId, userId, reason, staffTag) {
  const data = readWarns();
  if (!data[guildId]) data[guildId] = {};
  if (!data[guildId][userId]) data[guildId][userId] = [];
  data[guildId][userId].push({ reason, staffTag, date: Date.now() });
  writeWarns(data);
  return data[guildId][userId].length;
}

function getWarns(guildId, userId) {
  const data = readWarns();
  return data[guildId]?.[userId] || [];
}

function clearWarns(guildId, userId) {
  const data = readWarns();
  if (data[guildId]?.[userId]) {
    delete data[guildId][userId];
    writeWarns(data);
  }
}

// ── Color por acción ──────────────────────────────────────────
const ACTION_COLORS = {
  ban:   0xED4245,
  kick:  0xFEE75C,
  mute:  0xEB459E,
  warn:  0xFF9A00,
  unwarn:0x57F287,
};

// ── Función para enviar DM al usuario afectado ────────────────
async function notifyUser(user, action, reason, guildName) {
  try {
    const dmEmbed = new EmbedBuilder()
      .setTitle(`⚠️ Acción de moderación — ${guildName}`)
      .setDescription(`Has recibido una acción de moderación en **${guildName}**.`)
      .addFields(
        { name: '📋 Acción',  value: action,  inline: true },
        { name: '📝 Motivo',  value: reason,  inline: true },
      )
      .setColor(ACTION_COLORS[action.toLowerCase()] || 0xFF0000)
      .setTimestamp();
    await user.send({ embeds: [dmEmbed] });
  } catch { /* El usuario tiene DMs cerrados */ }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mod')
    .setDescription('🛡️ Sistema de moderación')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)

    // ── Subcomando: ban ───────────────────────────────────────
    .addSubcommand(sub => sub
      .setName('ban')
      .setDescription('🔨 Banea a un usuario del servidor')
      .addUserOption(opt => opt.setName('usuario').setDescription('Usuario a banear').setRequired(true))
      .addStringOption(opt => opt.setName('motivo').setDescription('Motivo del ban').setRequired(false))
      .addIntegerOption(opt => opt.setName('dias').setDescription('Días de mensajes a borrar (0-7)').setMinValue(0).setMaxValue(7).setRequired(false))
    )

    // ── Subcomando: kick ──────────────────────────────────────
    .addSubcommand(sub => sub
      .setName('kick')
      .setDescription('👢 Expulsa a un usuario del servidor')
      .addUserOption(opt => opt.setName('usuario').setDescription('Usuario a expulsar').setRequired(true))
      .addStringOption(opt => opt.setName('motivo').setDescription('Motivo de la expulsión').setRequired(false))
    )

    // ── Subcomando: warn ──────────────────────────────────────
    .addSubcommand(sub => sub
      .setName('warn')
      .setDescription('⚠️ Advierte a un usuario')
      .addUserOption(opt => opt.setName('usuario').setDescription('Usuario a advertir').setRequired(true))
      .addStringOption(opt => opt.setName('motivo').setDescription('Motivo de la advertencia').setRequired(true))
    )

    // ── Subcomando: mute ──────────────────────────────────────
    .addSubcommand(sub => sub
      .setName('mute')
      .setDescription('🔇 Silencia a un usuario temporalmente')
      .addUserOption(opt => opt.setName('usuario').setDescription('Usuario a silenciar').setRequired(true))
      .addIntegerOption(opt => opt.setName('minutos').setDescription('Duración en minutos (máx 40320 = 28 días)').setRequired(true).setMinValue(1).setMaxValue(40320))
      .addStringOption(opt => opt.setName('motivo').setDescription('Motivo del silencio').setRequired(false))
    )

    // ── Subcomando: unmute ────────────────────────────────────
    .addSubcommand(sub => sub
      .setName('unmute')
      .setDescription('🔊 Quita el silencio a un usuario')
      .addUserOption(opt => opt.setName('usuario').setDescription('Usuario a des-silenciar').setRequired(true))
    )

    // ── Subcomando: unwarn ────────────────────────────────────
    .addSubcommand(sub => sub
      .setName('unwarn')
      .setDescription('✅ Elimina todas las advertencias de un usuario')
      .addUserOption(opt => opt.setName('usuario').setDescription('Usuario').setRequired(true))
    )

    // ── Subcomando: historial ─────────────────────────────────
    .addSubcommand(sub => sub
      .setName('historial')
      .setDescription('📋 Ve el historial de advertencias de un usuario')
      .addUserOption(opt => opt.setName('usuario').setDescription('Usuario').setRequired(true))
    ),

  async execute(interaction) {
    const sub     = interaction.options.getSubcommand();
    const target  = interaction.options.getUser('usuario');
    const member  = await interaction.guild.members.fetch(target.id).catch(() => null);
    const motivo  = interaction.options.getString('motivo') || 'Sin motivo especificado';
    const { guild } = interaction;

    // ── Verificar jerarquía de roles ──────────────────────────
    if (member && sub !== 'historial' && sub !== 'unwarn') {
      if (member.roles.highest.position >= interaction.member.roles.highest.position) {
        return interaction.reply({
          content: '❌ No podés moderar a alguien con el mismo rango o superior al tuyo.',
          ephemeral: true,
        });
      }
    }

    try {
      // ════════════════════════════════════════════════════════
      // BAN
      // ════════════════════════════════════════════════════════
      if (sub === 'ban') {
        if (!member) return interaction.reply({ content: '❌ Usuario no encontrado en el servidor.', ephemeral: true });
        if (!member.bannable) return interaction.reply({ content: '❌ No puedo banear a este usuario.', ephemeral: true });

        const dias = interaction.options.getInteger('dias') || 0;

        // Confirmar acción con botones
        const confirmEmbed = new EmbedBuilder()
          .setTitle('🔨 Confirmar Ban')
          .setDescription(`¿Estás seguro de que querés banear a **${target.tag}**?`)
          .addFields(
            { name: '👤 Usuario',  value: `${target}`,  inline: true },
            { name: '📝 Motivo',   value: motivo,        inline: true },
            { name: '🗑️ Mensajes', value: `${dias} día(s) borrados`, inline: true },
          )
          .setColor(0xED4245)
          .setThumbnail(target.displayAvatarURL());

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('mod_confirm_ban').setLabel('✅ Confirmar Ban').setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId('mod_cancel').setLabel('❌ Cancelar').setStyle(ButtonStyle.Secondary),
        );

        const reply = await interaction.reply({ embeds: [confirmEmbed], components: [row], ephemeral: true });

        // Esperar confirmación
        const collector = reply.createMessageComponentCollector({ time: 30_000 });
        collector.on('collect', async btn => {
          if (btn.customId === 'mod_cancel') {
            await btn.update({ content: '❌ Ban cancelado.', embeds: [], components: [] });
            return collector.stop();
          }
          if (btn.customId === 'mod_confirm_ban') {
            await notifyUser(target, 'Ban', motivo, guild.name);
            await member.ban({ deleteMessageDays: dias, reason: motivo });

            const banEmbed = new EmbedBuilder()
              .setTitle('🔨 Usuario Baneado')
              .setThumbnail(target.displayAvatarURL())
              .addFields(
                { name: '👤 Usuario',    value: `${target.tag}`,                  inline: true },
                { name: '🆔 ID',         value: target.id,                         inline: true },
                { name: '📝 Motivo',     value: motivo,                            inline: true },
                { name: '👮 Moderador',  value: interaction.user.tag,              inline: true },
                { name: '🗑️ Mensajes',   value: `${dias} día(s) eliminados`,       inline: true },
              )
              .setColor(0xED4245)
              .setTimestamp();

            await btn.update({ embeds: [banEmbed], components: [] });
            collector.stop();
          }
        });
        return;
      }

      // ════════════════════════════════════════════════════════
      // KICK
      // ════════════════════════════════════════════════════════
      if (sub === 'kick') {
        if (!member) return interaction.reply({ content: '❌ Usuario no encontrado.', ephemeral: true });
        if (!member.kickable) return interaction.reply({ content: '❌ No puedo expulsar a este usuario.', ephemeral: true });

        await notifyUser(target, 'Kick', motivo, guild.name);
        await member.kick(motivo);

        const kickEmbed = new EmbedBuilder()
          .setTitle('👢 Usuario Expulsado')
          .setThumbnail(target.displayAvatarURL())
          .addFields(
            { name: '👤 Usuario',   value: target.tag,           inline: true },
            { name: '📝 Motivo',    value: motivo,               inline: true },
            { name: '👮 Moderador', value: interaction.user.tag, inline: true },
          )
          .setColor(0xFEE75C)
          .setTimestamp();

        return interaction.reply({ embeds: [kickEmbed] });
      }

      // ════════════════════════════════════════════════════════
      // WARN
      // ════════════════════════════════════════════════════════
      if (sub === 'warn') {
        const totalWarns = addWarn(guild.id, target.id, motivo, interaction.user.tag);
        await notifyUser(target, 'Advertencia', motivo, guild.name);

        const warnEmbed = new EmbedBuilder()
          .setTitle('⚠️ Advertencia Emitida')
          .setThumbnail(target.displayAvatarURL())
          .addFields(
            { name: '👤 Usuario',        value: target.tag,           inline: true },
            { name: '📝 Motivo',         value: motivo,               inline: true },
            { name: '👮 Moderador',      value: interaction.user.tag, inline: true },
            { name: '📊 Total warns',    value: `${totalWarns}`,      inline: true },
          )
          .setColor(0xFF9A00)
          .setFooter({ text: totalWarns >= 3 ? '⚠️ Este usuario tiene 3 o más advertencias.' : '' })
          .setTimestamp();

        return interaction.reply({ embeds: [warnEmbed] });
      }

      // ════════════════════════════════════════════════════════
      // MUTE (timeout)
      // ════════════════════════════════════════════════════════
      if (sub === 'mute') {
        if (!member) return interaction.reply({ content: '❌ Usuario no encontrado.', ephemeral: true });
        const minutos = interaction.options.getInteger('minutos');
        const ms      = minutos * 60 * 1000;

        await member.timeout(ms, motivo);
        await notifyUser(target, 'Mute', motivo, guild.name);

        const muteEmbed = new EmbedBuilder()
          .setTitle('🔇 Usuario Silenciado')
          .setThumbnail(target.displayAvatarURL())
          .addFields(
            { name: '👤 Usuario',    value: target.tag,           inline: true },
            { name: '⏱️ Duración',   value: `${minutos} minuto(s)`, inline: true },
            { name: '📝 Motivo',     value: motivo,               inline: true },
            { name: '👮 Moderador',  value: interaction.user.tag, inline: true },
          )
          .setColor(0xEB459E)
          .setTimestamp();

        return interaction.reply({ embeds: [muteEmbed] });
      }

      // ════════════════════════════════════════════════════════
      // UNMUTE
      // ════════════════════════════════════════════════════════
      if (sub === 'unmute') {
        if (!member) return interaction.reply({ content: '❌ Usuario no encontrado.', ephemeral: true });
        await member.timeout(null);

        const unmuteEmbed = new EmbedBuilder()
          .setTitle('🔊 Silencio Eliminado')
          .setDescription(`El silencio de **${target.tag}** fue removido.`)
          .setColor(0x57F287)
          .setTimestamp();

        return interaction.reply({ embeds: [unmuteEmbed] });
      }

      // ════════════════════════════════════════════════════════
      // UNWARN
      // ════════════════════════════════════════════════════════
      if (sub === 'unwarn') {
        clearWarns(guild.id, target.id);

        const unwarnEmbed = new EmbedBuilder()
          .setTitle('✅ Advertencias Eliminadas')
          .setDescription(`Todas las advertencias de **${target.tag}** fueron eliminadas.`)
          .setColor(0x57F287)
          .setTimestamp();

        return interaction.reply({ embeds: [unwarnEmbed] });
      }

      // ════════════════════════════════════════════════════════
      // HISTORIAL
      // ════════════════════════════════════════════════════════
      if (sub === 'historial') {
        const warns = getWarns(guild.id, target.id);

        const histEmbed = new EmbedBuilder()
          .setTitle(`📋 Historial de ${target.tag}`)
          .setThumbnail(target.displayAvatarURL())
          .setColor(warns.length === 0 ? 0x57F287 : 0xFF9A00)
          .setTimestamp();

        if (warns.length === 0) {
          histEmbed.setDescription('✅ Este usuario no tiene advertencias.');
        } else {
          const warnList = warns.map((w, i) => {
            const date = new Date(w.date).toLocaleDateString('es-AR');
            return `**#${i + 1}** — ${w.reason}\n👮 ${w.staffTag} • 📅 ${date}`;
          }).join('\n\n');

          histEmbed.setDescription(warnList);
          histEmbed.setFooter({ text: `Total: ${warns.length} advertencia(s)` });
        }

        // Botón para limpiar warns
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`clear_warns_${target.id}`)
            .setLabel('🗑️ Limpiar todas')
            .setStyle(ButtonStyle.Danger)
            .setDisabled(warns.length === 0),
        );

        return interaction.reply({ embeds: [histEmbed], components: [row], ephemeral: true });
      }

    } catch (err) {
      console.error(`[/mod ${sub}] Error:`, err);
      const payload = { content: `❌ Error: ${err.message}`, ephemeral: true };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload);
      } else {
        await interaction.reply(payload);
      }
    }
  },
};
