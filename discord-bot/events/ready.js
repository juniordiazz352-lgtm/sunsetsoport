// ============================================================
//  events/ready.js — Bot en línea
// ============================================================
const { ActivityType } = require('discord.js');

module.exports = {
  name: 'clientReady', // ← Nombre correcto para discord.js v14
  once: true,

  execute(client) {
    console.log(`\n✅ Bot conectado como: ${client.user.tag}`);
    console.log(`📡 Servidores: ${client.guilds.cache.size}`);

    client.user.setPresence({
      activities: [{ name: '🎫 Soporte | /panel-ticket', type: ActivityType.Watching }],
      status: 'online',
    });
  },
};
