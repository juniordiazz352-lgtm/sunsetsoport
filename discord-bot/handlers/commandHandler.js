// ============================================================
//  handlers/commandHandler.js — Carga todos los comandos
// ============================================================
const fs   = require('fs');
const path = require('path');

function loadCommands(client) {
  const commandsPath = path.join(__dirname, '..', 'commands');
  const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'));

  for (const file of commandFiles) {
    const command = require(path.join(commandsPath, file));
    if ('data' in command && 'execute' in command) {
      client.commands.set(command.data.name, command);
      console.log(`[CMD] Cargado: ${command.data.name}`);
    } else {
      console.warn(`[CMD] ⚠️  ${file} no tiene 'data' o 'execute'.`);
    }
  }
}

module.exports = { loadCommands };
