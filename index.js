require('dotenv').config();

const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { Telegraf, Markup } = require('telegraf');

const app = express();
const port = process.env.PORT || 3000;

// Basic middleware
app.use(express.json());

// Health endpoints
app.get('/', (_req, res) => {
	res.status(200).json({ ok: true, message: 'Music Telegram Bot is running' });
});

app.get('/health', (_req, res) => {
	res.status(200).send('ok');
});

// Static JSON API with provided content
app.get('/api/info', (_req, res) => {
	try {
		const jsonPath = path.join(__dirname, 'public', 'info.json');
		const raw = fs.readFileSync(jsonPath, 'utf-8');
		const data = JSON.parse(raw);
		res.status(200).json(data);
	} catch (err) {
		res.status(500).json({ error: 'Failed to load info.json' });
	}
});

// Start HTTP server first so Railway health checks pass even if BOT_TOKEN is missing
app.listen(port, () => {
	console.log(`[server] HTTP listening on port ${port}`);
});

// Telegram Bot setup (long polling)
const botToken = process.env.BOT_TOKEN;
if (!botToken) {
	console.warn('[bot] BOT_TOKEN not set. Telegram bot will not start. Set BOT_TOKEN in environment to enable.');
} else {
	const bot = new Telegraf(botToken);
	let isBotRunning = false;

	// In-memory store of last search results per chat
	// Structure: Map<chatId, Map<trackId, trackInfo>>
	const chatIdToTracks = new Map();

	function saveTracksForChat(chatId, tracks) {
		const map = new Map();
		for (const t of tracks) {
			map.set(String(t.trackId), t);
		}
		chatIdToTracks.set(String(chatId), map);
		// Simple cap: keep only the latest 50 chat caches
		if (chatIdToTracks.size > 50) {
			const firstKey = chatIdToTracks.keys().next().value;
			chatIdToTracks.delete(firstKey);
		}
	}

	function findTrack(chatId, trackId) {
		const map = chatIdToTracks.get(String(chatId));
		if (!map) return undefined;
		return map.get(String(trackId));
	}

	bot.start(async (ctx) => {
		await ctx.reply(
			'Hola! Envíame el nombre de una canción o artista y te mando previews de audio.\n\n' +
			'Comandos:\n' +
			'/help — Cómo usar el bot\n' +
			'/info — Información del servicio'
		);
	});

	bot.help(async (ctx) => {
		await ctx.reply(
			'Envía un texto con tu búsqueda (por ejemplo: "Daft Punk Get Lucky").\n' +
			'Te devolveré los mejores resultados y podrás escuchar un preview de 30s.\n' +
			'Nota: las previsualizaciones provienen de iTunes Search API.'
		);
	});

	bot.command('info', async (ctx) => {
		try {
			const baseUrl = process.env.PUBLIC_BASE_URL || `http://localhost:${port}`;
			const { data } = await axios.get(`${baseUrl}/api/info`);
			await ctx.reply(`Información:\n${data.title}\n\n${data.content}`);
		} catch (e) {
			await ctx.reply('No pude obtener la información por ahora.');
		}
	});

	bot.on('text', async (ctx) => {
		const query = ctx.message.text.trim();
		if (!query) {
			return ctx.reply('Escribe el nombre de una canción o artista.');
		}
		try {
			await ctx.reply('Buscando canciones...');
			const response = await axios.get('https://itunes.apple.com/search', {
				params: {
					term: query,
					media: 'music',
					entity: 'song',
					limit: 5,
					lang: 'es_es'
				}
			});
			const results = Array.isArray(response.data.results) ? response.data.results : [];
			if (results.length === 0) {
				return ctx.reply('No encontré resultados. Prueba con otro término.');
			}

			saveTracksForChat(ctx.chat.id, results);

			for (const track of results) {
				const durationSec = Math.round((track.trackTimeMillis || 0) / 1000);
				const minutes = Math.floor(durationSec / 60);
				const seconds = String(durationSec % 60).padStart(2, '0');
				const caption = `${track.trackName} — ${track.artistName}\nÁlbum: ${track.collectionName || 'N/D'}\nDuración: ${minutes}:${seconds}`;

				const keyboard = Markup.inlineKeyboard([
					[
						Markup.button.callback('▶️ Preview', `preview:${track.trackId}`),
						Markup.button.url('🔗 Enlace', track.trackViewUrl || track.collectionViewUrl || 'https://music.apple.com/')
					]
				]);

				await ctx.replyWithPhoto(
					{ url: track.artworkUrl100 || track.artworkUrl60 },
					{ caption, ...keyboard }
				);
			}
		} catch (err) {
			console.error('[bot] search error', err);
			await ctx.reply('Ocurrió un error al buscar. Intenta más tarde.');
		}
	});

	bot.on('callback_query', async (ctx) => {
		try {
			const data = ctx.callbackQuery.data || '';
			if (!data.startsWith('preview:')) {
				return ctx.answerCbQuery();
			}
			const trackId = data.split(':')[1];
			const track = findTrack(ctx.chat.id, trackId);
			if (!track) {
				await ctx.answerCbQuery('No encuentro el preview. Haz otra búsqueda.');
				return;
			}
			await ctx.answerCbQuery('Enviando preview...');
			await ctx.replyWithAudio(
				{ url: track.previewUrl },
				{
					title: track.trackName,
					performer: track.artistName,
					thumb: track.artworkUrl100 || track.artworkUrl60
				}
			);
		} catch (err) {
			console.error('[bot] preview error', err);
			try { await ctx.answerCbQuery('Error al enviar el preview'); } catch (_) {}
		}
	});

	// Launch bot (long polling)
	bot.launch().then(() => {
		isBotRunning = true;
		console.log('[bot] Bot started with long polling');
	}).catch((err) => {
		console.error('[bot] launch error', err);
	});

	// Enable graceful stop
	process.once('SIGINT', () => { if (isBotRunning) bot.stop('SIGINT'); });
	process.once('SIGTERM', () => { if (isBotRunning) bot.stop('SIGTERM'); });
}

// Prevent unhandled rejections from crashing the process
process.on('unhandledRejection', (reason) => {
	console.error('[process] Unhandled Rejection:', reason);
});