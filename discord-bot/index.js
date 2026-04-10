// ============================================================
//  index.js — Punto de entrada principal del bot
// ============================================================
require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Collection } = require('discord.js');
const { loadCommands } = require('./handlers/commandHandler');
const { loadEvents }   = require('./handlers/eventHandler');
const { startAutoClose } = require('./utils/autoClose');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.Message],
});

client.commands = new Collection();

loadCommands(client);
loadEvents(client);

// Iniciar auto-cierre de tickets inactivos cuando el bot esté listo
client.once('clientReady', () => {
  startAutoClose(client);
});

client.login(process.env.TOKEN);
