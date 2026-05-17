const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const express = require('express');
const puppeteer = require('puppeteer');

const app = express();
const port = process.env.PORT || 3000;

// Definición de tu número personal (con el '1' para México)
const NUMERO_DESTINO = process.env.NUMERO_DESTINO || '5216566519713@c.us';

// Mapa en memoria para enlazar tus respuestas con los clientes correctos
const enrutadorMensajes = new Map();

// --- Servidor Web para Render (Health Check) ---
app.get('/', (req, res) => res.send('Bot de WhatsApp Activo 🚀'));
app.listen(port, () => console.log(`Servidor en puerto ${port}`));

// --- Configuración del Bot y Entorno ---
const client = new Client({
    authStrategy: new LocalAuth({ dataPath: './sessions' }),
    puppeteer: {
        headless: true,
        executablePath: puppeteer.executablePath(),
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu',
            // --- NUEVAS REGLAS DE OPTIMIZACIÓN EXTREMA ---
            '--disable-software-rasterizer', // Apaga el renderizado por software
            '--disable-extensions', // Evita cargar cualquier extensión del navegador
            '--mute-audio', // Bloquea decodificadores de audio
            '--disable-background-networking', // Apaga telemetría y actualizaciones de Chrome
            '--js-flags="--max-old-space-size=256"' // Fuerza a V8 (motor JS) a limpiar la basura de RAM al llegar a 256MB
        ],
    }
});

// --- Eventos de Inicialización ---
client.on('qr', (qr) => {
    console.log('--- ESCANEA EL SIGUIENTE QR CON EL NÚMERO DEL BOT ---');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('¡Bot vinculado y listo para operar en producción!');
});

// --- Lógica de Enrutamiento Avanzado de Mensajes ---
client.on('message', async (msg) => {
    // Rendimiento: Ignorar grupos inmediatamente
    if (msg.isGroupMsg) return;

    // Lógica ADMIN: Detectar cuando tú "respondes" (citas) un mensaje del bot
    if (msg.from === NUMERO_DESTINO) {
        if (msg.hasQuotedMsg) {
            const mensajeCitado = await msg.getQuotedMessage();
            const clienteDestino = enrutadorMensajes.get(mensajeCitado.id._serialized);
            
            if (clienteDestino) {
                // Enviar tu respuesta al cliente correcto
                await client.sendMessage(clienteDestino, msg.body);
            }
        }
        return; // Retorno temprano para no procesar tus propios mensajes
    }

    // Lógica CLIENTES: Reenviar solo el texto crudo y guardar el rastro
    const mensajeReenviado = await client.sendMessage(NUMERO_DESTINO, msg.body);
    
    // Vincular el ID del mensaje reenviado con el número del cliente
    enrutadorMensajes.set(mensajeReenviado.id._serialized, msg.from);
});

// --- Iniciar Cliente ---
client.initialize();

// Manejo de cierre seguro (Graceful shutdown)
process.on('SIGINT', async () => {
    console.log('\nApagando el bot y liberando la sesión de forma segura...');
    await client.destroy();
    process.exit(0);
});
