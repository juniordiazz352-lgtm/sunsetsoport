// ============================================================
//  events/interactionCreate.js — Router central de interacciones
//  Maneja: Slash Commands, Botones, Modales y Select Menus
// ============================================================
const { InteractionType } = require('discord.js');

// Sub-handlers importados
const handleSlash    = require('../handlers/slashHandler');
const handleButton   = require('../handlers/buttonHandler');
const handleModal    = require('../handlers/modalHandler');
const handleSelect   = require('../handlers/selectHandler');

module.exports = {
  name: 'interactionCreate',
  once: false,

  async execute(interaction, client) {
    try {
      // ── 1. Slash Commands ─────────────────────────────────
      if (interaction.isChatInputCommand()) {
        return await handleSlash(interaction, client);
      }

      // ── 2. Botones ────────────────────────────────────────
      if (interaction.isButton()) {
        return await handleButton(interaction, client);
      }

      // ── 3. Modales (formularios) ──────────────────────────
      if (interaction.type === InteractionType.ModalSubmit) {
        return await handleModal(interaction, client);
      }

      // ── 4. Select Menus ───────────────────────────────────
      if (interaction.isStringSelectMenu()) {
        return await handleSelect(interaction, client);
      }

    } catch (error) {
      console.error('[interactionCreate] Error no capturado:', error);

      // Respuesta de error genérica al usuario
      const payload = {
        content: '❌ Ocurrió un error al procesar tu interacción. Intenta de nuevo.',
        ephemeral: true,
      };

      try {
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(payload);
        } else {
          await interaction.reply(payload);
        }
      } catch (_) { /* silencio si ya fue respondida */ }
    }
  },
};
