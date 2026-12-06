const selectMovies = `
  SELECT t.metadata || jsonb_strip_nulls(jsonb_build_object(
    'id', t.id, 'title', t.title, 'type', t.kind, 'description', t.description,
    'rating', t.rating, 'backdropUrl', t.backdrop_url, 'thumbnailUrl', t.thumbnail_url,
    'cinemaOnly', CASE WHEN t.section_id = 'cine' THEN true END,
    'trailerUrl', CASE WHEN $1::boolean OR t.section_id IS DISTINCT FROM 'cine' THEN t.trailer_url END,
    'trailerStartSeconds', CASE WHEN $1::boolean OR t.section_id IS DISTINCT FROM 'cine' THEN t.trailer_start_seconds END,
    'genres', COALESCE(g.names, ARRAY[]::text[]), 'seasons', s.items
  )) AS movie, t.section_id AS "sectionId", t.featured_position AS "featuredPosition", t.rank
  FROM titles t
  LEFT JOIN LATERAL (
    SELECT array_agg(genre_name ORDER BY sort_order) AS names
    FROM title_genres WHERE title_id = t.id
  ) g ON true
  LEFT JOIN LATERAL (
    SELECT jsonb_agg(jsonb_build_object('number', number, 'episodeCount', episode_count) ORDER BY number) AS items
    FROM seasons WHERE title_id = t.id
  ) s ON true`;

export async function loadCatalog(db) {
  const sections = await db.query('SELECT id, name AS category FROM catalog_sections ORDER BY sort_order, id');
  const titles = await db.query(`${selectMovies} ORDER BY t.sort_order, t.id`, [false]);
  return { sections: sections.rows, titles: titles.rows };
}

export async function searchCatalog(db, query, genre) {
  const result = await db.query(`${selectMovies}
    WHERE ($2 = '' OR $2 = ANY(g.names))
    ORDER BY t.sort_order, t.id`, [false, genre]);
  const movies = result.rows.map(({ movie }) => movie);
  // Preserve Unicode case matching regardless of the database locale.
  const text = query.toLowerCase();
  return text ? movies.filter((movie) => [movie.title, movie.description, ...movie.genres]
    .join(' ').toLowerCase().includes(text)) : movies;
}

export async function loadTitle(db, id) {
  const result = await db.query(`${selectMovies} WHERE t.id = $2`, [true, id]);
  return result.rows[0]?.movie;
}
