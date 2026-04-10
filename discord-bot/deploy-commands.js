// ============================================================
//  deploy-commands.js — Registra los Slash Commands en Discord
//  Ejecutar con: node deploy-commands.js
// ============================================================
require('dotenv').config();
const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

const commands = [];
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'));

for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  if ('data' in command) {
    commands.push(command.data.toJSON());
    console.log(`✅ Comando cargado: ${command.data.name}`);
  }
}

const rest = new REST().setToken(process.env.TOKEN);

(async () => {
  try {
    console.log(`\n🔄 Registrando ${commands.length} comando(s)...`);
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: commands }
    );
    console.log('✅ Comandos registrados exitosamente.');
  } catch (error) {
    console.error('❌ Error al registrar comandos:', error);
  }
})();
