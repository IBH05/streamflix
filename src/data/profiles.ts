import type { Movie } from '../types/movie';

export type Profile = 'adult' | 'kids';

// Unknown and pending ratings are excluded rather than assumed to be suitable.
const kidsRatings = new Set(['G', 'PG', 'TV-Y', 'TV-Y7', 'TV-G', 'TV-PG', 'TP', 'A', 'AA']);
export const canWatch = (movie: Movie, profile: Profile) => profile === 'adult' || (!movie.cinemaOnly && movie.source !== 'tmdb' && kidsRatings.has(movie.rating.trim().toUpperCase()));
