import { readFile } from 'node:fs/promises';
import { CATALOG, HERO_MOVIE } from '../src/data/movies';
import { TOP_TEN } from '../src/data/ranking';
import { trailerForMovie } from '../src/data/trailers';
import { createPool } from './db.mjs';
import type { Movie } from '../src/types/movie';

const sectionIds = ['colecciones', 'peliculas', 'series'];
const featuredIds = [HERO_MOVIE.id, 'dahmer', 'spider-man-un-nuevo-dia'];
const imported: { movies: Movie[]; cinema: Movie[]; series: Movie[]; anime: Movie[] } = JSON.parse(await readFile(new URL('../db/tmdb-catalog.json', import.meta.url), 'utf8'));
const family: { movies: Movie[]; series: Movie[] } = JSON.parse(await readFile(new URL('../db/kids-catalog.json', import.meta.url), 'utf8'));
const familyIds = new Set([...family.movies, ...family.series].map(({ id }) => id));
const otherTitles = (movies: Movie[]) => movies.filter(({ id }) => !familyIds.has(id));
const importedTitles = (movies: Movie[], sectionId: string) => movies.map(({ id, source, ...movie }) => ({
  movie: { ...movie, id: id.replace('tmdb-movie-', 'pelicula-').replace('tmdb-tv-', 'serie-'), tmdbId: id }, sectionId,
}));
const titles = [
  { movie: HERO_MOVIE, sectionId: null },
  ...CATALOG.flatMap((section, index) => section.movies.map((movie) => ({ movie, sectionId: sectionIds[index] }))),
  ...importedTitles(otherTitles(imported.movies), 'peliculas'),
  ...importedTitles(otherTitles(imported.cinema), 'cine'),
  ...importedTitles(otherTitles(imported.series), 'series'),
  ...importedTitles(otherTitles(imported.anime), 'anime'),
  ...importedTitles(family.movies, 'peliculas'),
  ...importedTitles(family.series, 'series'),
];

const pool = createPool();
try {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
    await db.query(`INSERT INTO catalog_sections (id, name, sort_order) VALUES ('cine', 'Solo en cine', -1)
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order`);
    await db.query("UPDATE titles SET section_id = 'peliculas' WHERE section_id = 'cine'");
    await db.query(`INSERT INTO catalog_sections (id, name, sort_order) VALUES ('anime', 'Top 10 de anime', 3)
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order`);
    await db.query("UPDATE titles SET section_id = 'series' WHERE section_id = 'anime'");

    for (const [index, section] of CATALOG.entries()) {
      await db.query(`INSERT INTO catalog_sections (id, name, sort_order) VALUES ($1, $2, $3)
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order`,
      [sectionIds[index], section.category, index]);
    }

    for (const [index, { movie, sectionId }] of titles.entries()) {
      const {
        id, title, description, type, rating, backdropUrl, thumbnailUrl, trailerUrl,
        trailerStartSeconds, genres, seasons, ...metadata
      } = { ...movie, ...trailerForMovie(movie.id) };
      const rank = TOP_TEN.findIndex((item) => item.id === id) + 1;
      const featured = featuredIds.indexOf(id) + 1;

      await db.query(`INSERT INTO titles (
          id, title, description, kind, rating, section_id, sort_order, featured_position,
          rank, backdrop_url, thumbnail_url, trailer_url, trailer_start_seconds, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title, description = EXCLUDED.description, kind = EXCLUDED.kind,
          rating = EXCLUDED.rating, section_id = EXCLUDED.section_id, sort_order = EXCLUDED.sort_order,
          featured_position = EXCLUDED.featured_position, rank = EXCLUDED.rank,
          backdrop_url = EXCLUDED.backdrop_url, thumbnail_url = EXCLUDED.thumbnail_url,
          trailer_url = EXCLUDED.trailer_url, trailer_start_seconds = EXCLUDED.trailer_start_seconds,
          metadata = EXCLUDED.metadata`,
      [id, title, description, type, rating, sectionId, index, featured || null, rank || null,
        backdropUrl, thumbnailUrl, trailerUrl, trailerStartSeconds, metadata]);

      await db.query('DELETE FROM title_genres WHERE title_id = $1', [id]);
      for (const [position, genre] of genres.entries()) {
        await db.query('INSERT INTO genres (name) VALUES ($1) ON CONFLICT DO NOTHING', [genre]);
        await db.query('INSERT INTO title_genres (title_id, genre_name, sort_order) VALUES ($1, $2, $3)', [id, genre, position]);
      }

      await db.query('DELETE FROM seasons WHERE title_id = $1', [id]);
      for (const season of seasons ?? []) {
        await db.query('INSERT INTO seasons (title_id, number, episode_count) VALUES ($1, $2, $3)',
          [id, season.number, season.episodeCount]);
      }
    }

    await db.query('COMMIT');
    console.log(`Catálogo importado: ${titles.length} títulos.`);
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
} finally {
  await pool.end();
}
