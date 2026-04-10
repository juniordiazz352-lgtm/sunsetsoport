// ============================================================
//  events/messageCreate.js — Comandos de prefijo: !say y !embed
// ============================================================
const {
  EmbedBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');

module.exports = {
  name: 'messageCreate',
  once: false,

  async execute(message, client) {
    // Ignorar bots y mensajes sin prefijo
    if (message.author.bot) return;
    if (!message.content.startsWith('!')) return;

    const args    = message.content.slice(1).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    // ── !say — El bot repite lo que escribís ──────────────────
    // Uso: !say Hola a todos!
    if (command === 'say') {
      // Requiere permiso de administrador
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return message.reply({ content: '❌ Solo administradores pueden usar `!say`.', ephemeral: true });
      }

      const texto = args.join(' ');
      if (!texto) return message.reply('⚠️ Escribí un mensaje después de `!say`.');

      try {
        await message.channel.send(texto);
        await message.delete().catch(() => {}); // Borra el comando original
      } catch (err) {
        console.error('[!say] Error:', err);
        message.reply('❌ No pude enviar el mensaje. ¿Tengo permisos?');
      }
      return;
    }

    // ── !embed — Crea un embed de anuncio interactivo ─────────
    // Uso: !embed  (sin argumentos — abre un modal vía DM/canal)
    if (command === 'embed') {
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return message.reply({ content: '❌ Solo administradores pueden usar `!embed`.', flags: 64 });
      }

      // Como !embed es un comando de prefijo (no slash), no podemos
      // abrir un Modal directamente. En cambio enviamos un botón
      // que al presionarlo abre el Modal de forma válida.
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('open_embed_modal')
          .setLabel('✏️ Crear Embed')
          .setStyle(ButtonStyle.Primary)
      );

      await message.reply({
        content: '📢 Presioná el botón para configurar tu anuncio:',
        components: [row],
      });
      return;
    }
  },
};
