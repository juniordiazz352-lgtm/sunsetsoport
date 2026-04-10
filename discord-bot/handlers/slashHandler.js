// ============================================================
//  handlers/slashHandler.js — Ejecuta el slash command correcto
// ============================================================

async function handleSlash(interaction, client) {
  const command = client.commands.get(interaction.commandName);

  if (!command) {
    return interaction.reply({
      content: `❌ Comando \`${interaction.commandName}\` no encontrado.`,
      ephemeral: true,
    });
  }

  try {
    await command.execute(interaction, client);
  } catch (error) {
    console.error(`[Slash /${interaction.commandName}] Error:`, error);
    const payload = { content: '❌ Error al ejecutar el comando.', ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload);
    } else {
      await interaction.reply(payload);
    }
  }
}

module.exports = handleSlash;
