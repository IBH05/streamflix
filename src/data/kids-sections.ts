import type { Movie } from '../types/movie';

const featuredIds = ['el-viaje-de-chihiro', 'nuestro-planeta'];
const preschoolSeries = new Set([
  'tmdb-tv-82728', // Bluey
  'tmdb-tv-12225', // Peppa Pig
  'tmdb-tv-57532', // Paw Patrol
  'tmdb-tv-502', // Plaza Sésamo
  'tmdb-tv-656', // Jorge el curioso
  'tmdb-tv-3934', // La Casa de Mickey Mouse
  'tmdb-tv-79', // Dora, la exploradora
  'tmdb-tv-111474', // La Casa de Muñecas de Gabby
]);

export function kidsSections(movies: Movie[]) {
  const featured = featuredIds.flatMap((id) => movies.find((movie) => movie.id === id) ?? []);
  const remaining = movies.filter(({ id }) => !featuredIds.includes(id));
  const films = remaining.filter(({ type }) => type === 'movie');
  const series = remaining.filter(({ type }) => type === 'series');
  const isAdventure = (movie: Movie) => movie.genres.some((genre) => genre === 'Aventura' || genre === 'Acción');
  const isPreschool = (movie: Movie) => Boolean(movie.tmdbId && preschoolSeries.has(movie.tmdbId));

  return [
    { id: 'colecciones', category: 'Para descubrir', movies: featured },
    { id: 'peliculas', category: 'Películas de aventura', movies: films.filter(isAdventure) },
    { id: 'peliculas-familia', category: 'Películas en familia', movies: films.filter((movie) => !isAdventure(movie)) },
    { id: 'series', category: 'Series para los más pequeños', movies: series.filter(isPreschool) },
    { id: 'series-aventura', category: 'Series de aventuras y comedia', movies: series.filter((movie) => !isPreschool(movie)) },
  ];
}
