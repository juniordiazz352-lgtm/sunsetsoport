# 🤖 Discord Support Bot — Node.js + Discord.js v14

Bot de soporte con sistema de tickets, formularios y paneles dinámicos.  
Diseñado para deployar en **Render** con código en **GitHub**.

---

## 📁 Estructura del proyecto

```
discord-bot/
├── index.js                  # Entrada principal
├── deploy-commands.js        # Registrar slash commands
├── package.json
├── .env.example              # Variables de entorno (copiá a .env)
├── .gitignore
│
├── commands/
│   ├── setup.js              # /setup
│   ├── panel-ticket.js       # /panel-ticket
│   ├── panel-form.js         # /panel-form
│   └── crear-form.js         # /crear-form
│
├── events/
│   ├── ready.js              # Bot conectado
│   ├── messageCreate.js      # !say y !embed
│   └── interactionCreate.js  # Router de interacciones
│
├── handlers/
│   ├── commandHandler.js     # Carga comandos dinámicamente
│   ├── eventHandler.js       # Carga eventos dinámicamente
│   ├── slashHandler.js       # Ejecuta slash commands
│   ├── buttonHandler.js      # Maneja botones
│   ├── modalHandler.js       # Maneja modales
│   └── selectHandler.js      # Maneja select menus
│
├── utils/
│   ├── database.js           # Persistencia JSON
│   └── transcript.js         # Generador de transcripciones HTML
│
└── data/                     # Generado automáticamente
    ├── config.json
    ├── forms.json
    └── tickets.json
```

---

## 🚀 Configuración paso a paso

### 1. Crear la aplicación en Discord Developer Portal

1. Entrá a [discord.com/developers/applications](https://discord.com/developers/applications)
2. **New Application** → ponele nombre al bot
3. Sección **Bot** → **Add Bot** → copiá el **TOKEN**
4. En **Bot** activá estos Privileged Intents:
   - ✅ Server Members Intent
   - ✅ Message Content Intent
5. Sección **OAuth2 → URL Generator**:
   - Scopes: `bot` + `applications.commands`
   - Bot Permissions: `Administrator`
6. Copiá la URL generada, abrila en el navegador e invitá el bot a tu servidor

### 2. Obtener los IDs necesarios

> **Activar Modo Desarrollador**: Discord → Ajustes → Avanzado → Modo Desarrollador ✅

| Dato | Cómo obtenerlo |
|------|----------------|
| `TOKEN` | Discord Developer Portal → Bot → Token |
| `CLIENT_ID` | Developer Portal → OAuth2 → Client ID |
| `GUILD_ID` | Clic derecho en tu servidor → Copiar ID |

### 3. Subir a GitHub

```bash
git init
git add .
git commit -m "🤖 Initial bot setup"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
git push -u origin main
```

### 4. Deploy en Render

1. Entrá a [render.com](https://render.com) → **New → Web Service**
2. Conectá tu repo de GitHub
3. Configurá el servicio:
   - **Name**: discord-bot (o el nombre que quieras)
   - **Runtime**: `Node`
   - **Build Command**: `npm install && node deploy-commands.js`
   - **Start Command**: `node index.js`
4. En **Environment Variables** agregá:
   ```
   TOKEN     = tu_token_aqui
   CLIENT_ID = tu_client_id_aqui
   GUILD_ID  = tu_guild_id_aqui
   ```
5. **Create Web Service** → ¡listo!

> ⚠️ **Importante sobre Render Free**: Los servicios gratuitos se "duermen" tras 15 min de inactividad.  
> Para que el bot esté siempre online usá el plan **Starter ($7/mes)** o configurá un ping externo con [UptimeRobot](https://uptimerobot.com).

> ⚠️ **Persistencia de datos**: En Render el filesystem es efímero (se resetea al redeploy).  
> Si necesitás que `config.json` y `forms.json` persistan entre redeploys, activá un **Disk** en Render y apuntalo a `/home/claude/discord-bot/data`.

---

## 🎮 Comandos del bot

### Slash Commands (/)

| Comando | Descripción | Permisos |
|---------|-------------|----------|
| `/setup` | Configura logs, rol staff y categoría de tickets | Admin |
| `/panel-ticket` | Crea un panel visual con botones para abrir tickets | Admin |
| `/panel-form` | Publica un panel con menú desplegable de formularios | Admin |
| `/crear-form` | Crea un formulario personalizado con preguntas | Admin |

### Comandos de prefijo (!)

| Comando | Descripción | Permisos |
|---------|-------------|----------|
| `!say <mensaje>` | El bot repite tu mensaje en el canal | Admin |
| `!embed` | Abre un formulario para crear un embed de anuncio | Admin |

---

## 📋 Flujo de uso recomendado

```
1. /setup          → Configurar el bot
2. /crear-form     → Crear formularios (opcional)
3. /panel-ticket   → Publicar panel de tickets en el canal de soporte
4. /panel-form     → Publicar panel de formularios (opcional)
```

---

## 🔒 Sistema de tickets

1. Usuario hace clic en un botón del panel → se abre un **Modal**
2. Completa el formulario → se crea un canal privado `categoria-N`
3. Solo el usuario y el staff pueden ver el canal
4. Dentro del ticket hay 3 botones:
   - **🔒 Cerrar** → genera transcripción y elimina el canal *(solo staff)*
   - **👤 Reclamar** → renombra el canal a `reclamado-staffname` *(solo staff)*
   - **📑 Transcripción** → envía el historial al canal de logs *(solo staff)*

---

## ❓ Preguntas frecuentes

**¿Cómo obtengo el ID de una categoría?**  
Activá el Modo Desarrollador, clic derecho en la categoría → **Copiar ID**.

**El bot no responde a los slash commands**  
Ejecutá `node deploy-commands.js` localmente o asegurate de que el Build Command en Render lo incluya.

**Error de permisos al crear canales**  
El bot necesita permiso de **Administrador** o al menos **Gestionar Canales** y poder ver la categoría.
