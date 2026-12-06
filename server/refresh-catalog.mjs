import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import './db.mjs';
import { createTmdbClient } from './tmdb.mjs';

const tmdb = createTmdbClient({ token: process.env.TMDB_READ_TOKEN?.trim(), key: process.env.TMDB_API_KEY?.trim() });
const destination = new URL('../db/tmdb-catalog.json', import.meta.url);
const family = JSON.parse(await readFile(new URL('../db/kids-catalog.json', import.meta.url), 'utf8'));
const familyIds = [...family.movies, ...family.series].map(({ id }) => id);
const movies = process.argv.includes('--series') ? JSON.parse(await readFile(destination, 'utf8')) : await tmdb.catalogMovies(familyIds);
const catalog = { ...movies, ...await tmdb.catalogSeries(familyIds) };
const temporary = new URL(`.tmdb-catalog-${randomUUID()}.tmp`, destination);
try {
  await writeFile(temporary, `${JSON.stringify(catalog, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  await rename(temporary, destination);
} finally {
  await rm(temporary, { force: true });
}
console.log(`${catalog.movies.length} películas, ${catalog.cinema.length} títulos de cine, ${catalog.series.length} series y ${catalog.anime.length} animes.`);
