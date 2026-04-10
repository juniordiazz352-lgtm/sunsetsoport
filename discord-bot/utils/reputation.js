// ============================================================
//  utils/reputation.js — Sistema de reputación/ratings
// ============================================================
const db = require('./database');

/**
 * Guarda la calificación de un ticket
 */
function saveRating(guildId, staffId, rating, comment = '') {
  const fs   = require('fs');
  const path = require('path');
  const file = path.join(__dirname, '..', 'data', 'reputation.json');

  let data = {};
  if (fs.existsSync(file)) {
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { data = {}; }
  }

  if (!data[guildId]) data[guildId] = {};
  if (!data[guildId][staffId]) {
    data[guildId][staffId] = { total: 0, count: 0, ratings: [] };
  }

  data[guildId][staffId].total += rating;
  data[guildId][staffId].count += 1;
  data[guildId][staffId].ratings.push({
    rating,
    comment,
    date: Date.now(),
  });

  // Guardar solo las últimas 50 reseñas
  if (data[guildId][staffId].ratings.length > 50) {
    data[guildId][staffId].ratings = data[guildId][staffId].ratings.slice(-50);
  }

  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

/**
 * Obtiene las estadísticas de reputación de un staff
 */
function getReputation(guildId, staffId) {
  const fs   = require('fs');
  const path = require('path');
  const file = path.join(__dirname, '..', 'data', 'reputation.json');

  if (!fs.existsSync(file)) return null;
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return data[guildId]?.[staffId] || null;
  } catch { return null; }
}

/**
 * Obtiene el top de staff por reputación
 */
function getTopStaff(guildId, limit = 5) {
  const fs   = require('fs');
  const path = require('path');
  const file = path.join(__dirname, '..', 'data', 'reputation.json');

  if (!fs.existsSync(file)) return [];
  try {
    const data  = JSON.parse(fs.readFileSync(file, 'utf8'));
    const guild = data[guildId] || {};

    return Object.entries(guild)
      .map(([staffId, stats]) => ({
        staffId,
        avg: stats.count > 0 ? (stats.total / stats.count).toFixed(1) : 0,
        count: stats.count,
      }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, limit);
  } catch { return []; }
}

/**
 * Convierte número a estrellas
 */
function toStars(rating) {
  const stars = ['⭐', '⭐⭐', '⭐⭐⭐', '⭐⭐⭐⭐', '⭐⭐⭐⭐⭐'];
  return stars[Math.min(Math.max(rating, 1), 5) - 1] || '⭐';
}

module.exports = { saveRating, getReputation, getTopStaff, toStars };
