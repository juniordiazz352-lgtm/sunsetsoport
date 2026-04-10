// ============================================================
//  utils/database.js — Persistencia con archivos JSON
//  Compatible con Render (usa /tmp para escritura en prod)
// ============================================================
const fs   = require('fs');
const path = require('path');

// En Render el filesystem es efímero, pero para config del bot
// los archivos se recrean al reiniciar si no se usan Disks.
// Si querés persistencia real en Render → activá un Disk en /data
const DATA_DIR = path.join(__dirname, '..', 'data');

// Crear directorio si no existe
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

/**
 * Lee un archivo JSON del directorio data/
 * @param {string} filename - Nombre del archivo sin extensión
 * @returns {Object} Datos parseados o objeto vacío
 */
function readData(filename) {
  const filePath = path.join(DATA_DIR, `${filename}.json`);
  if (!fs.existsSync(filePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return {};
  }
}

/**
 * Escribe datos en un archivo JSON del directorio data/
 * @param {string} filename - Nombre del archivo sin extensión
 * @param {Object} data - Datos a guardar
 */
function writeData(filename, data) {
  const filePath = path.join(DATA_DIR, `${filename}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// ── Helpers específicos por módulo ────────────────────────────

function getConfig(guildId) {
  const all = readData('config');
  return all[guildId] || null;
}

function setConfig(guildId, config) {
  const all = readData('config');
  all[guildId] = config;
  writeData('config', all);
}

function getForms(guildId) {
  const all = readData('forms');
  return all[guildId] || {};
}

function setForm(guildId, formId, formData) {
  const all = readData('forms');
  if (!all[guildId]) all[guildId] = {};
  all[guildId][formId] = formData;
  writeData('forms', all);
}

function getTicketCounter(guildId) {
  const all = readData('tickets');
  return all[guildId]?.counter || 0;
}

function incrementTicketCounter(guildId) {
  const all = readData('tickets');
  if (!all[guildId]) all[guildId] = { counter: 0 };
  all[guildId].counter += 1;
  writeData('tickets', all);
  return all[guildId].counter;
}

function saveTicket(guildId, channelId, ticketData) {
  const all = readData('tickets');
  if (!all[guildId]) all[guildId] = { counter: 0 };
  if (!all[guildId].list) all[guildId].list = {};
  all[guildId].list[channelId] = ticketData;
  writeData('tickets', all);
}

function getTicket(guildId, channelId) {
  const all = readData('tickets');
  return all[guildId]?.list?.[channelId] || null;
}

function deleteTicket(guildId, channelId) {
  const all = readData('tickets');
  if (all[guildId]?.list?.[channelId]) {
    delete all[guildId].list[channelId];
    writeData('tickets', all);
  }
}

module.exports = {
  getConfig, setConfig,
  getForms, setForm,
  getTicketCounter, incrementTicketCounter,
  saveTicket, getTicket, deleteTicket,
};
