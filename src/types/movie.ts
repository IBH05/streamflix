export interface SeriesSeason {
  number: number;
  episodeCount: number;
}

export interface EpisodeSelection {
  season: number;
  episode: number;
}

export interface SeriesEpisode {
  number: number;
  title: string;
  description?: string;
  descriptionLanguage?: 'en';
  duration?: number;
  airDate?: string;
  imageUrl?: string;
}

export interface CastMember {
  id: number;
  name: string;
  character?: string;
  imageUrl?: string;
}

export interface WatchAvailability {
  link?: string;
  groups: {
    type: 'flatrate' | 'free' | 'ads' | 'rent' | 'buy';
    providers: { id: number; name: string; logoUrl?: string }[];
  }[];
}

export interface Movie {
  id: string;
  source?: 'tmdb';
  tmdbId?: string;
  cinemaOnly?: boolean;
  title: string;
  subtitle?: string;
  type: 'movie' | 'series';
  description: string;
  year: number;
  releaseDate?: string;
  rating: string;
  durationOrSeasons: string;
  seasons?: SeriesSeason[];
  matchRate: number;
  voteAverage?: number;
  qualityBadges: string[];
  genres: string[];
  cast: string[];
  castMembers?: CastMember[];
  director: string;
  backdropUrl: string;
  thumbnailUrl: string;
  trailerUrl?: string;
  youtubeTrailer?: { key: string; name?: string };
  availability?: WatchAvailability;
  trailerStartSeconds?: number;
  /** Framing used only by the homepage hero trailer. Zoom 1 means no extra crop. */
  heroTrailerFraming?: {
    zoom: number;
    position: string;
    mobile?: { zoom: number; position: string };
  };
  awardBadge?: string;
  progressPercent?: number;
  remainingTime?: string;
}
