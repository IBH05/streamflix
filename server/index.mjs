import express from 'express';
import { loadCatalog, loadTitle, searchCatalog } from './catalog.mjs';
import { createPool } from './db.mjs';
import { createTmdbClient, tmdbIdFor } from './tmdb.mjs';
import { accountRouter, accountView, allowsTitle, cinemaPrices, sessionMiddleware } from './accounts.mjs';

const db = createPool();
const tmdb = createTmdbClient({ token: process.env.TMDB_READ_TOKEN?.trim(), key: process.env.TMDB_API_KEY?.trim() });
const app = express();
app.disable('x-powered-by');
app.use('/api', sessionMiddleware(db));
app.use('/api/account', accountRouter(db, tmdb));

const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const titleKey = (movie) => `${movie.type}:${movie.year}:${normalize(movie.title).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()}`;

app.get('/api/catalog', async (request, response) => {
  const [catalog, account] = await Promise.all([loadCatalog(db), accountView(db, request.session)]);
  response.set('Cache-Control', 'no-store');
  response.json({ ...catalog, titles: catalog.titles.filter(({ movie }) => allowsTitle(movie, request.session)), tmdbEnabled: tmdb.enabled, account, cinemaPrices });
});

app.get('/api/catalog/discover', async (request, response) => {
  if (request.session?.profile === 'kids') return response.json([]);
  const premieres = await tmdb.premieres();
  if (premieres.length) response.set('Cache-Control', 'private, max-age=900');
  response.json(premieres);
});

app.get('/api/catalog/titles', async (request, response) => {
  const { q = '', genre = '', source = 'local' } = request.query;
  if (typeof q !== 'string' || q.length > 120 || q.includes('\0') ||
      typeof genre !== 'string' || genre.length > 80 || genre.includes('\0') ||
      (source !== 'local' && source !== 'all')) {
    return response.status(400).json({ error: 'Filtros inválidos.' });
  }
  const query = q.trim();
  const selectedGenre = genre.trim();
  const [matches, remote] = await Promise.all([
    searchCatalog(db, query, selectedGenre),
    source === 'all' && request.session?.profile !== 'kids' && query.length >= 2 ? tmdb.search(query) : [],
  ]);
  const local = matches.filter((movie) => allowsTitle(movie, request.session));
  const localTitles = new Set(local.map(titleKey));
  const localIds = new Set(local.map(({ id, tmdbId }) => tmdbId ?? tmdbIdFor(id)));
  const cinemaAliases = remote.length ? await db.query("SELECT metadata->>'tmdbId' AS alias FROM titles WHERE section_id = 'cine' AND metadata->>'tmdbId' = ANY($1::text[])", [remote.map(({ id }) => id)]) : { rows: [] };
  const suppressedAliases = new Set(cinemaAliases.rows.map(({ alias }) => alias));
  const external = remote.filter((movie) => !localIds.has(movie.id) && !suppressedAliases.has(movie.id) && !localTitles.has(titleKey(movie)) &&
    (!selectedGenre || movie.genres.some((name) => normalize(name) === normalize(selectedGenre))));
  response.json([...local, ...external]);
});

app.get('/api/catalog/titles/:id', async (request, response) => {
  let { id } = request.params;
  if (!/^[a-z0-9-]{1,100}$/.test(id)) {
    return response.status(400).json({ error: 'Identificador inválido.' });
  }
  let movie;
  const kids = request.session?.profile === 'kids';
  if (/^tmdb-movie-[1-9]\d*$/.test(id)) {
    const { rows: [cinema] } = await db.query("SELECT id FROM titles WHERE section_id = 'cine' AND metadata->>'tmdbId' = $1", [id]);
    if (cinema) id = cinema.id;
  }
  if (id.startsWith('tmdb-')) {
    if (kids) return response.status(404).json({ error: 'Título no disponible para este perfil.' });
    try {
      movie = await tmdb.title(id);
    } catch {
      return response.status(502).json({ error: 'No se pudo consultar la ficha de TMDB.' });
    }
  } else {
    movie = await loadTitle(db, id);
    if (movie && !allowsTitle(movie, request.session)) return response.status(404).json({ error: 'Título no disponible para este perfil.' });
    if (movie && kids) {
      const externalId = movie.tmdbId ?? tmdbIdFor(id);
      if (/^tmdb-(movie|tv)-[1-9]\d{0,9}$/.test(externalId)) {
        movie.tmdbId = externalId;
        if (tmdb.enabled) movie.availability = await tmdb.providers(externalId).catch(() => undefined);
      }
    } else if (movie && (movie.cinemaOnly || request.query.source === 'all') && tmdb.enabled) {
      const external = await tmdb.title(movie.tmdbId ?? tmdbIdFor(id)).catch(() => null);
      if (external) {
        const { tmdbId, availability, youtubeTrailer, castMembers, seasons, durationOrSeasons } = external;
        movie = { ...movie, tmdbId, availability, youtubeTrailer: youtubeTrailer ?? movie.youtubeTrailer, castMembers, seasons,
          durationOrSeasons: movie.type === 'series' ? durationOrSeasons : movie.durationOrSeasons || durationOrSeasons };
      }
    }
  }
  if (!movie) return response.status(404).json({ error: 'Título no encontrado.' });
  if (movie.tmdbId && !request.sessionHash) response.set('Cache-Control', 'private, max-age=900');
  response.json(movie);
});

app.get('/api/catalog/titles/:id/seasons/:number', async (request, response) => {
  const { id, number } = request.params;
  if (!/^[a-z0-9-]{1,100}$/.test(id) || !/^[1-9]\d{0,2}$/.test(number)) {
    return response.status(400).json({ error: 'Serie o temporada inválida.' });
  }
  const season = Number(number);
  let externalId = tmdbIdFor(id);
  if (request.session?.profile === 'kids') {
    const movie = await loadTitle(db, id);
    if (movie?.type !== 'series' || !allowsTitle(movie, request.session) || !movie.seasons?.some((item) => item.number === season)) {
      return response.status(404).json({ error: 'Temporada no disponible para este perfil.' });
    }
    externalId = movie.tmdbId ?? externalId;
  }
  if (!/^tmdb-tv-[1-9]\d{0,9}$/.test(externalId)) {
    return response.status(400).json({ error: 'Serie o temporada inválida.' });
  }
  try {
    const episodes = await tmdb.season(externalId, season);
    if (!episodes) return response.status(404).json({ error: 'Temporada no encontrada.' });
    if (!request.sessionHash) response.set('Cache-Control', 'private, max-age=900');
    response.json(episodes);
  } catch {
    response.status(502).json({ error: 'No se pudieron consultar los episodios de TMDB.' });
  }
});

app.use((_request, response) => response.status(404).json({ error: 'Ruta no encontrada.' }));
app.use((error, _request, response, _next) => {
  if (error instanceof URIError || error.type === 'entity.parse.failed') return response.status(400).json({ error: 'Petición inválida.' });
  if (error.type === 'entity.too.large') return response.status(413).json({ error: 'Petición demasiado grande.' });
  console.error('Error de catálogo:', error.message);
  response.status(500).json({ error: 'No se pudo consultar el catálogo.' });
});

const port = Number(process.env.API_PORT || 3001);
const host = process.env.API_HOST || '127.0.0.1';
app.listen(port, host, () => console.log(`API de Streamflix en http://${host}:${port}`));
