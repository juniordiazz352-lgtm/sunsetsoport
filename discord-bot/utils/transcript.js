// ============================================================
//  utils/transcript.js — Generador de transcripciones HTML
// ============================================================
const fs   = require('fs');
const path = require('path');

/**
 * Genera un archivo HTML con el historial del canal
 * @param {TextChannel} channel - Canal del ticket
 * @param {Object} ticketData   - Datos del ticket guardados
 * @returns {string} Ruta del archivo generado
 */
async function generateTranscript(channel, ticketData) {
  // Obtener hasta 500 mensajes del canal
  const messages = await channel.messages.fetch({ limit: 100 });
  const sorted   = [...messages.values()].reverse();

  const rows = sorted.map(msg => {
    const time    = new Date(msg.createdTimestamp).toLocaleString('es-AR');
    const avatar  = msg.author.displayAvatarURL({ size: 32 });
    const content = escapeHtml(msg.content || '[sin contenido de texto]');
    const embeds  = msg.embeds.length ? `<em>[${msg.embeds.length} embed(s)]</em>` : '';
    return `
      <div class="msg">
        <img class="av" src="${avatar}" />
        <div class="body">
          <span class="user">${escapeHtml(msg.author.username)}</span>
          <span class="time">${time}</span>
          <p>${content}${embeds}</p>
        </div>
      </div>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<title>Transcripción — ${channel.name}</title>
<style>
  body { background:#1e1f22; color:#dbdee1; font-family:sans-serif; margin:0; padding:20px; }
  h1   { color:#5865f2; border-bottom:1px solid #3b3d45; padding-bottom:10px; }
  .meta{ color:#949ba4; font-size:.85rem; margin-bottom:20px; }
  .msg { display:flex; gap:12px; padding:8px 0; border-bottom:1px solid #2b2d31; }
  .av  { width:36px; height:36px; border-radius:50%; flex-shrink:0; }
  .body{ flex:1; }
  .user{ font-weight:700; color:#fff; margin-right:8px; }
  .time{ color:#72767d; font-size:.78rem; }
  p    { margin:4px 0 0; line-height:1.5; }
  em   { color:#949ba4; font-style:italic; }
</style>
</head>
<body>
<h1>📑 Transcripción del Ticket</h1>
<div class="meta">
  <strong>Canal:</strong> #${channel.name}<br/>
  <strong>Abierto por:</strong> ${ticketData?.userName || 'Desconocido'}<br/>
  <strong>Categoría:</strong> ${ticketData?.category || 'N/A'}<br/>
  <strong>Fecha:</strong> ${new Date().toLocaleString('es-AR')}
</div>
${rows}
</body>
</html>`;

  // Guardar en /tmp para que no llene el repo
  const tmpDir  = '/tmp';
  const outPath = path.join(tmpDir, `transcript-${channel.name}-${Date.now()}.html`);
  fs.writeFileSync(outPath, html, 'utf8');
  return outPath;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = { generateTranscript };
