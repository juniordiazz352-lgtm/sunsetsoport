// ============================================================
//  events/ready.js — Se dispara cuando el bot está en línea
// ============================================================
const { ActivityType } = require('discord.js');

module.exports = {
  name: 'ready',
  once: true, // Solo se ejecuta una vez al iniciar

  execute(client) {
    console.log(`\n✅ Bot conectado como: ${client.user.tag}`);
    console.log(`📡 Servidores: ${client.guilds.cache.size}`);

    // Actividad visible en el perfil del bot
    client.user.setPresence({
      activities: [{ name: '🎫 Soporte | /panel-ticket', type: ActivityType.Watching }],
      status: 'online',
    });
  },
};
