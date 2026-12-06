const apiBase = 'https://api.themoviedb.org/3';
const language = 'es-MX';
const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const region = 'MX';
const remoteId = /^tmdb-(movie|tv)-([1-9]\d{0,9})$/;
const providerTypes = ['flatrate', 'free', 'ads', 'rent', 'buy'];
const localIds = new Map([
  ['star-wars-episodio-3', 'tmdb-movie-1895'],
  ['batman-inicia', 'tmdb-movie-272'],
  ['batman-el-caballero-de-la-noche', 'tmdb-movie-155'],
  ['batman-el-caballero-de-la-noche-asciende', 'tmdb-movie-49026'],
  ['spider-man-un-nuevo-dia', 'tmdb-movie-969681'],
  ['dahmer', 'tmdb-tv-113988'],
  ['mad-max-furia-en-el-camino', 'tmdb-movie-76341'],
  ['el-viaje-de-chihiro', 'tmdb-movie-129'],
  ['huye', 'tmdb-movie-419430'],
  ['la-la-land', 'tmdb-movie-313369'],
  ['parasitos', 'tmdb-movie-496243'],
  ['ford-vs-ferrari', 'tmdb-movie-359724'],
  ['breaking-bad', 'tmdb-tv-1396'],
  ['stranger-things', 'tmdb-tv-66732'],
  ['shogun', 'tmdb-tv-126308'],
  ['arcane', 'tmdb-tv-94605'],
  ['the-bear', 'tmdb-tv-136315'],
  ['the-office', 'tmdb-tv-2316'],
  ['jujutsu-kaisen', 'tmdb-tv-95479'],
  ['nuestro-planeta', 'tmdb-tv-83880'],
]);

export function tmdbIdFor(id) {
  return localIds.get(id) ?? id;
}

function trailerVideo(videos = []) {
  const trailers = videos.filter(({ site, type, key }) => site === 'YouTube' && type === 'Trailer' && /^[\w-]{11}$/.test(key));
  const preferred = trailers.find(({ official, iso_639_1 }) => official && iso_639_1 === 'es')
    ?? trailers.find(({ official }) => official) ?? trailers[0];
  return preferred ? { key: preferred.key, name: preferred.name } : undefined;
}

function watchAvailability(results, images) {
  const availability = results?.[region];
  if (!availability) return undefined;
  const groups = providerTypes.flatMap((type) => {
    const providers = (availability[type] ?? []).map((item) => ({
      id: item.provider_id,
      name: item.provider_name,
      logoUrl: imageUrl(images, 'logo', 'w92', item.logo_path),
    }));
    return providers.length ? [{ type, providers }] : [];
  });
  if (!groups.length) return undefined;
  const link = /^https:\/\/www\.themoviedb\.org\/(movie|tv)\//.test(availability.link) ? availability.link : undefined;
  return { groups, link };
}

function imageUrl(config, kind, preferredSize, path) {
  if (!path || !/^\/[a-zA-Z0-9_.-]+$/.test(path) || !config?.secure_base_url?.startsWith('https://')) return '';
  const sizes = config[`${kind}_sizes`] ?? [];
  const size = sizes.includes(preferredSize) ? preferredSize : sizes.at(-1);
  return size ? `${config.secure_base_url}${size}${path}` : '';
}

function toMovie(data, kind, images, genres) {
  const title = data.title || data.name || data.original_title || data.original_name;
  if (data.adult || !title || !Number.isInteger(data.id) || data.id <= 0) return null;
  const series = kind === 'tv';
  const backdrop = imageUrl(images, 'backdrop', 'w780', data.backdrop_path);
  const poster = imageUrl(images, 'poster', 'w500', data.poster_path);
  const creators = series ? data.created_by : data.credits?.crew?.filter(({ job }) => job === 'Director');
  const seasonCount = data.number_of_seasons ?? 0;
  const releaseDate = data.release_date || data.first_air_date || '';

  return {
    id: `tmdb-${kind}-${data.id}`,
    source: 'tmdb',
    title,
    type: series ? 'series' : 'movie',
    description: data.overview || 'Sinopsis no disponible.',
    year: Number(releaseDate.slice(0, 4)) || 0,
    releaseDate: releaseDate || undefined,
    rating: 'Sin clasificar',
    durationOrSeasons: series && seasonCount > 0
      ? `${seasonCount} ${seasonCount === 1 ? 'temporada' : 'temporadas'}`
      : data.runtime > 0 ? `${data.runtime} min` : '',
    seasons: data.seasons?.filter((season) => season.season_number > 0 && season.episode_count > 0)
      .map((season) => ({ number: season.season_number, episodeCount: season.episode_count })),
    matchRate: 0,
    voteAverage: data.vote_count > 0 ? data.vote_average : undefined,
    qualityBadges: [],
    genres: data.genres?.map(({ name }) => name) ?? (data.genre_ids ?? []).map((id) => genres.get(id)).filter(Boolean),
    cast: (data.credits?.cast ?? []).slice(0, 5).map(({ name }) => name),
    castMembers: data.credits?.cast?.slice(0, 12).map((person) => ({
      id: person.id, name: person.name, character: person.character,
      imageUrl: imageUrl(images, 'profile', 'w185', person.profile_path),
    })),
    director: creators?.map(({ name }) => name).join(', ') ?? '',
    youtubeTrailer: trailerVideo(data.videos?.results),
    availability: watchAvailability(data['watch/providers']?.results, images),
    backdropUrl: backdrop || poster,
    thumbnailUrl: backdrop || poster,
  };
}

export function createTmdbClient({ token, key }) {
  const enabled = Boolean(token || key);
  const cache = new Map();
  let retryAt = 0;

  async function fetchJson(url) {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    else url.searchParams.set('api_key', key);
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(3500), redirect: 'error' });
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after');
      const seconds = Number(retryAfter);
      const when = retryAfter && Number.isFinite(seconds) ? Date.now() + seconds * 1000 : Date.parse(retryAfter);
      retryAt = Math.max(Date.now() + minute, when || 0);
    }
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`TMDB HTTP ${response.status}`);
    return response.json();
  }

  function request(path, params, ttl) {
    const url = new URL(`${apiBase}${path}`);
    url.search = new URLSearchParams({ language, ...params }).toString();
    const id = url.toString();
    const cached = cache.get(id);
    if (cached?.pending) return cached.pending;
    if (cached && (cached.expires > Date.now() || retryAt > Date.now())) return Promise.resolve(cached.value);
    if (retryAt > Date.now()) return Promise.reject(new Error('TMDB HTTP 429'));
    if (!cached && cache.size >= 512) cache.delete(cache.keys().next().value);
    const entry = { value: cached?.value, expires: 0, pending: null };
    entry.pending = fetchJson(url).then((value) => {
      entry.value = value;
      entry.expires = Date.now() + (value === null ? 10 * minute : ttl);
      return value;
    }).catch((error) => {
      if (!cached) {
        if (cache.get(id) === entry) cache.delete(id);
        throw error;
      }
      entry.expires = Date.now() + minute;
      return cached.value;
    }).finally(() => { entry.pending = null; });
    cache.set(id, entry);
    return entry.pending;
  }

  const configuration = () => request('/configuration', {}, 7 * day).catch(() => null);
  const genreList = async (kind) => {
    const result = await request(`/genre/${kind}/list`, {}, 7 * day).catch(() => null);
    return new Map((result?.genres ?? []).map(({ id, name }) => [id, name]));
  };

  async function mapResults(results, requiredKind) {
    const titles = (results ?? []).filter(({ media_type }) => requiredKind || media_type === 'movie' || media_type === 'tv');
    if (!titles.length) return [];
    const kinds = [...new Set(titles.map(({ media_type }) => requiredKind ?? media_type))];
    const [config, ...genreMaps] = await Promise.all([configuration(), ...kinds.map(genreList)]);
    return titles.map((item) => {
      const kind = requiredKind ?? item.media_type;
      return toMovie(item, kind, config?.images, genreMaps[kinds.indexOf(kind)]);
    }).filter(Boolean);
  }

  return {
    enabled,
    async catalogSeries(excludedIds = []) {
      if (!enabled) throw new Error('Configura TMDB para actualizar las series.');
      const excluded = new Set([...localIds.values(), ...excludedIds]);
      const list = async (params) => {
        const payload = await request('/discover/tv', { include_adult: 'false', ...params }, day);
        const candidates = (payload?.results ?? []).filter(({ id, adult }) => !adult && !excluded.has(`tmdb-tv-${id}`));
        return (await mapResults(candidates, 'tv')).slice(0, 10);
      };
      const [series, anime] = await Promise.all([
        list({ sort_by: 'vote_count.desc', without_genres: '16' }),
        list({ sort_by: 'vote_average.desc', with_genres: '16', with_original_language: 'ja', 'vote_count.gte': '600' }),
      ]);
      if (series.length !== 10 || anime.length !== 10) throw new Error('TMDB no devolvió suficientes series o anime.');
      return { series, anime };
    },
    async catalogMovies(excludedIds = []) {
      if (!enabled) throw new Error('Configura TMDB para actualizar el catálogo.');
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      const recent = new Date(Date.parse(today) - 28 * day).toISOString().slice(0, 10);
      const excluded = new Set([...localIds.values(), ...excludedIds]);
      const theatrical = await request('/discover/movie', {
        region, 'release_date.gte': recent, 'release_date.lte': today, with_release_type: '2|3', sort_by: 'popularity.desc',
      }, 12 * hour);
      const cinema = [];
      const candidates = (theatrical?.results ?? []).filter(({ adult, id }) => !adult && !excluded.has(`tmdb-movie-${id}`));
      for (let index = 0; index < candidates.length && cinema.length < 10; index += 4) {
        const verified = await Promise.all(candidates.slice(index, index + 4).map(async (movie) => {
          const data = await request(`/movie/${movie.id}/watch/providers`, {}, day);
          return data?.results && !watchAvailability(data.results) ? movie : null;
        }));
        cinema.push(...verified.filter(Boolean));
      }
      const exclusive = new Set(cinema.map(({ id }) => id));
      const movies = new Map();
      for (let page = 1; movies.size < 50 && page <= 6; page++) {
        const data = await request('/discover/movie', {
          sort_by: 'vote_count.desc', 'primary_release_date.lte': `${Number(today.slice(0, 4)) - 1}-12-31`, page: String(page),
        }, day);
        for (const movie of data?.results ?? []) {
          if (!movie.adult && !excluded.has(`tmdb-movie-${movie.id}`) && !exclusive.has(movie.id)) movies.set(movie.id, movie);
        }
      }
      const [catalog, cinemaMovies] = await Promise.all([mapResults([...movies.values()], 'movie'), mapResults(cinema, 'movie')]);
      if (catalog.length < 50 || cinemaMovies.length === 0) throw new Error('TMDB no devolvió suficientes películas para renovar el catálogo.');
      return { checkedOn: today, movies: catalog.slice(0, 50), cinema: cinemaMovies.slice(0, 10) };
    },
    async premieres() {
      if (!enabled) return [];
      const date = (value) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(value);
      const today = date(new Date());
      const start = date(new Date(Date.now() - 35 * day));
      const common = { include_adult: 'false', sort_by: 'popularity.desc' };
      const [movies, series] = await Promise.all([
        request('/discover/movie', { ...common, region, 'release_date.gte': start, 'release_date.lte': today, with_release_type: '2|3|4' }, 12 * hour).catch(() => null),
        request('/discover/tv', { ...common, 'first_air_date.gte': start, 'first_air_date.lte': today }, 12 * hour).catch(() => null),
      ]);
      const [movieTitles, seriesTitles] = await Promise.all([mapResults(movies?.results, 'movie'), mapResults(series?.results, 'tv')]);
      return Array.from({ length: 8 }, (_, index) => [movieTitles[index], seriesTitles[index]]).flat().filter(Boolean);
    },
    async search(query) {
      if (!enabled) return [];
      const text = query.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
      const data = await request('/search/multi', { query: text, include_adult: 'false', page: '1' }, 12 * hour).catch(() => null);
      return mapResults(data?.results);
    },
    async title(id) {
      const match = id.match(remoteId);
      if (!enabled || !match) return null;
      const [, kind, externalId] = match;
      const [details, config] = await Promise.all([
        request(`/${kind}/${externalId}`, { append_to_response: 'credits,videos,watch/providers', include_video_language: 'es,en' }, day),
        configuration(),
      ]);
      const movie = details && toMovie(details, kind, config?.images, new Map());
      return movie ? { ...movie, tmdbId: id } : null;
    },
    async providers(id) {
      const match = id.match(remoteId);
      if (!enabled || !match) return undefined;
      const [, kind, externalId] = match;
      const [data, config] = await Promise.all([
        request(`/${kind}/${externalId}/watch/providers`, {}, day),
        configuration(),
      ]);
      return watchAvailability(data?.results, config?.images);
    },
    async season(id, number) {
      const match = id.match(remoteId);
      if (!enabled || match?.[1] !== 'tv') return null;
      const path = `/tv/${match[2]}/season/${number}`;
      const [season, config] = await Promise.all([
        request(path, {}, day),
        configuration(),
      ]);
      if (!season?.episodes) return null;

      const missing = new Set(season.episodes.filter(({ overview }) => !overview?.trim()).map(({ episode_number }) => episode_number));
      const summaries = new Map();
      for (const language of ['es-ES', 'en-US']) {
        if (!missing.size) break;
        const translated = await request(path, { language }, day).catch(() => null);
        for (const { episode_number, overview } of translated?.episodes ?? []) {
          const description = overview?.trim();
          if (description && missing.delete(episode_number)) {
            summaries.set(episode_number, { description, descriptionLanguage: language === 'en-US' ? 'en' : undefined });
          }
        }
      }

      return season.episodes.map((episode) => ({
        number: episode.episode_number,
        title: episode.name,
        description: episode.overview?.trim() || undefined,
        ...summaries.get(episode.episode_number),
        duration: episode.runtime,
        airDate: episode.air_date,
        imageUrl: imageUrl(config?.images, 'still', 'w300', episode.still_path),
      }));
    },
  };
}
