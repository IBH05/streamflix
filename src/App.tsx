'use client';

import { SearchX } from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchCatalog, type Catalog } from './data/catalog-api';
import { accountRequest, type Account, type CheckoutPayment } from './data/account-api';
import { useMovieDetails } from './hooks/useMovieDetails';
import { AccountDialog } from './components/AccountDialog';
import { CheckoutDialog } from './components/CheckoutDialog';
import { ContentRow } from './components/ContentRow';
import { HeroCarousel } from './components/HeroCarousel';
import { MovieCard } from './components/MovieCard';
import { MovieDetailsModal } from './components/MovieDetailsModal';
import { Navbar } from './components/Navbar';
import { RankedRow } from './components/RankedRow';
import { VideoPlayer } from './components/VideoPlayer';
import { WelcomePage } from './components/WelcomePage';
import PlatformsBanner from './components/PlatformsBanner';
import type { EpisodeSelection, Movie } from './types/movie';
import { canWatch, type Profile } from './data/profiles';
import { kidsSections } from './data/kids-sections';

const welcomeTrailerIds = ['star-wars-episodio-3', 'nuestro-planeta', 'jujutsu-kaisen'];

export function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const refresh = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog<Catalog>('', controller.signal).then(setCatalog).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  const replaceAccount = async (account: Account | null) => {
    refresh.current?.abort();
    const controller = new AbortController();
    refresh.current = controller;
    setCatalog((current) => current && { ...current, account });
    try {
      const next = await fetchCatalog<Catalog>('', controller.signal);
      if (!controller.signal.aborted) setCatalog(next);
    } finally {
      if (refresh.current === controller) refresh.current = null;
    }
  };

  const updateAccount = (account: Account, field: 'favorites' | 'purchase') => {
    const changes = field === 'favorites'
      ? { favoriteIds: account.favoriteIds, externalFavorites: account.externalFavorites }
      : { purchasedIds: account.purchasedIds, membershipExpiresAt: account.membershipExpiresAt };
    setCatalog((current) => current?.account?.id === account.id && current.account.profile === account.profile
      ? { ...current, account: { ...current.account, ...changes } } : current);
  };

  if (catalog) return <CatalogApp catalog={catalog} replaceAccount={replaceAccount} updateAccount={updateAccount} />;
  return <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink px-4 text-center text-white">
    {error ? <>
      <p role="alert">No se pudo cargar el catálogo.</p>
      <button type="button" className="rounded-md bg-white px-4 py-2 font-semibold text-black" onClick={() => { setError(false); setAttempt((current) => current + 1); }}>Reintentar</button>
    </> : <p role="status">Cargando catálogo…</p>}
  </div>;
}

function CatalogApp({ catalog, replaceAccount, updateAccount }: {
  catalog: Catalog;
  replaceAccount: (account: Account | null) => Promise<void>;
  updateAccount: (account: Account, field: 'favorites' | 'purchase') => void;
}) {
  const account = catalog.account ?? null;
  const allMovies = useMemo(() => catalog.titles.map(({ movie }) => movie), [catalog]);
  const [videoMovie, setVideoMovie] = useState<Movie | null>(null);
  const [videoEpisode, setVideoEpisode] = useState<EpisodeSelection | undefined>();
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [checkoutMovie, setCheckoutMovie] = useState<Movie | null>(null);
  const [membershipFlow, setMembershipFlow] = useState<'onboarding' | 'catalog' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [genre, setGenre] = useState('');
  const [premieres, setPremieres] = useState<Movie[]>([]);
  const [search, setSearch] = useState<{ key: string; movies: Movie[] | null } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [accountError, setAccountError] = useState('');
  const savingFavorite = useRef(false);
  const profile = account?.profile ?? 'adult';

  const visibleMovies = allMovies.filter((movie) => canWatch(movie, profile));
  const cinemaTitles = visibleMovies.filter(({ cinemaOnly }) => cinemaOnly);
  const cinemaIds = new Set(cinemaTitles.map(({ tmdbId }) => tmdbId));
  const favoriteIds = account?.favoriteIds ?? [];
  const externalFavorites = profile === 'adult' ? account?.externalFavorites ?? [] : [];
  const activeFavorites = [
    ...favoriteIds.flatMap((id) => visibleMovies.find((movie) => movie.id === id && !movie.cinemaOnly) ?? []),
    ...externalFavorites.filter(({ id }) => !cinemaIds.has(id)),
  ];
  const sections = catalog.sections.map((section) => ({
    ...section,
    movies: catalog.titles.filter(({ sectionId, movie }) => sectionId === section.id && canWatch(movie, profile)).map(({ movie }) => movie),
  }));
  const kidsRows = profile === 'kids' ? kidsSections(visibleMovies) : null;
  const ranking = catalog.titles.flatMap(({ movie, rank }) => rank === null ? [] : [{ movie, rank }])
    .sort((a, b) => a.rank - b.rank).map(({ movie }) => movie);
  const visibleRanking = ranking.filter((movie) => canWatch(movie, profile));
  const featured = catalog.titles.flatMap(({ movie, featuredPosition }) => featuredPosition === null ? [] : [{ movie, featuredPosition }])
    .sort((a, b) => a.featuredPosition - b.featuredPosition).map(({ movie }) => movie);
  const genres = [...new Set(visibleMovies.flatMap((movie) => movie.genres))].sort((a, b) => a.localeCompare(b, 'es'));
  const query = searchQuery.trim();
  const useTmdb = Boolean(account && catalog.tmdbEnabled && profile === 'adult');
  const searchRemote = useTmdb && query.length >= 2;
  const searchKey = query || genre ? new URLSearchParams({ q: query, genre, source: searchRemote ? 'all' : 'local' }).toString() : '';
  const currentSearch = search?.key === searchKey ? search : null;
  const filteredMovies = currentSearch?.movies?.filter((movie) => canWatch(movie, profile));
  const detailId = selectedMovie?.id;
  const ownsTitle = (movie: Movie) => account?.purchasedIds.includes(movie.id) ?? false;
  const canPlayCinema = (movie: Movie) => Boolean(account && profile === 'adult' && (
    ownsTitle(movie) || (account.membershipExpiresAt && Date.parse(account.membershipExpiresAt) > Date.now())
  ));
  const canBuyTitle = (movie: Movie) => movie.cinemaOnly === true && profile === 'adult' && !canPlayCinema(movie);
  const { movie: detailMovie, loading: detailLoading } = useMovieDetails(detailId, useTmdb);
  const closeDetails = useCallback(() => setSelectedMovie(null), []);
  const closeVideo = useCallback(() => setVideoMovie(null), []);

  useEffect(() => {
    if (!useTmdb) return;
    const controller = new AbortController();
    fetchCatalog<Movie[]>('/discover', controller.signal).then(setPremieres).catch(() => {});
    return () => controller.abort();
  }, [useTmdb]);

  useEffect(() => {
    if (!searchKey) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchCatalog<Movie[]>(`/titles?${searchKey}`, controller.signal)
        .then((movies) => { if (!controller.signal.aborted) setSearch({ key: searchKey, movies }); })
        .catch(() => { if (!controller.signal.aborted) setSearch({ key: searchKey, movies: null }); });
    }, searchRemote ? 450 : 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [searchKey, searchRemote]);

  const resetNavigation = () => {
    setVideoMovie(null); setSelectedMovie(null); setCheckoutMovie(null); setMembershipFlow(null); setShowHistory(false); setSearchQuery(''); setGenre(''); setAccountError('');
    window.scrollTo({ top: 0 });
  };

  const changeProfile = async (next: Profile, pin?: string) => {
    const updated = await accountRequest<Account>('/profile', { profile: next, pin });
    resetNavigation();
    await replaceAccount(updated);
  };

  const logout = async () => {
    await accountRequest('/logout', {});
    resetNavigation();
    await replaceAccount(null);
  };

  const completeCheckout = async (payment: CheckoutPayment, titleId?: string) => {
    const updated = await accountRequest<Account>('/purchases', { titleId, ...payment });
    updateAccount(updated, 'purchase');
    setCheckoutMovie(null);
    setMembershipFlow(null);
  };
  const playMovie = (movie: Movie, episode?: EpisodeSelection) => {
    if (!canWatch(movie, profile) || (movie.cinemaOnly && !canPlayCinema(movie))) return;
    setVideoEpisode(episode);
    setVideoMovie(movie);
  };
  const showDetails = (movie: Movie) => {
    if (!canWatch(movie, profile) || movie.id === detailId) return;
    setSelectedMovie(movie);
  };
  const openCheckout = (movie: Movie) => {
    if (!movie.cinemaOnly || profile !== 'adult') return;
    showDetails(movie);
    if (!canBuyTitle(movie)) return;
    setCheckoutMovie(movie);
  };
  const isFavorite = (movie: Movie | null) => Boolean(movie && activeFavorites.some((favorite) => favorite.id === movie.id));
  const toggleFavorite = (movie: Movie) => {
    if (!account || savingFavorite.current || movie.cinemaOnly || cinemaIds.has(movie.id) || !canWatch(movie, profile)) return;
    savingFavorite.current = true;
    setAccountError('');
    void accountRequest<Account>(`/favorites/${encodeURIComponent(movie.id)}`, { saved: !isFavorite(movie) }, 'PUT')
      .then((updated) => updateAccount(updated, 'favorites')).catch((error) => setAccountError(error.message)).finally(() => { savingFavorite.current = false; });
  };
  const showWelcome = !account || membershipFlow === 'onboarding';
  return (
    <div className="flex min-h-dvh flex-col bg-ink text-white">
      {accountError && <p role="alert" className="fixed bottom-4 left-4 z-[70] max-w-sm rounded-lg border border-red-500/40 bg-neutral-950 px-4 py-2 text-sm text-red-200">{accountError}</p>}
      {showWelcome ? <WelcomePage trailers={welcomeTrailerIds.flatMap((id) => allMovies.find((movie) => movie.id === id && movie.trailerUrl) ?? [])}
        fallback={featured[0]?.backdropUrl} rows={[
        { type: 'top', title: 'Top 10 en Películas y Series', movies: ranking },
        { type: 'series', title: 'Series para disfrutar', movies: sections.find(({ id }) => id === 'series')?.movies ?? [] },
        { type: 'anime', title: 'Top 10 de anime', movies: sections.find(({ id }) => id === 'anime')?.movies ?? [] },
        { type: 'cinema', title: 'Solo en cine', movies: cinemaTitles },
      ]} onAuthenticated={async (updated, registered) => {
        if (registered) setMembershipFlow('onboarding');
        window.scrollTo({ top: 0 });
        await replaceAccount(updated).catch(() => setAccountError('La sesión está abierta. Recarga la página para actualizar el catálogo.'));
      }} /> : <>
      <Navbar onSearch={setSearchQuery} genre={genre} genres={genres} onGenre={setGenre} searchValue={searchQuery} myListCount={activeFavorites.length} profile={profile} account={account} onProfileChange={changeProfile} onHistory={() => setShowHistory(true)} onLogout={logout} key={profile} />
      {videoMovie && canWatch(videoMovie, profile) && <VideoPlayer key={videoMovie.id} movie={videoMovie} episode={videoEpisode} useTmdb={useTmdb} kidsProfile={profile === 'kids'} onBack={closeVideo} />}
      {searchKey ? (
        <main className="flex-1 px-4 pb-20 pt-40 md:px-12">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="break-words font-outfit text-2xl font-bold sm:text-3xl">{query ? `Resultados para «${query}»` : genre}</h1>
              {query && genre && <p className="mt-2 text-sm text-neutral-400">Género: {genre}</p>}
            </div>
            {filteredMovies && <span className="text-sm text-neutral-400">{filteredMovies.length} {filteredMovies.length === 1 ? 'título' : 'títulos'}</span>}
          </div>
          {!currentSearch ? <p role="status">Buscando…</p> : !filteredMovies ? <p role="alert">No se pudo consultar el catálogo.</p> : filteredMovies.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{filteredMovies.map((movie) => <MovieCard key={movie.id} layout="grid" movie={movie} onMoreInfo={showDetails} isFavorite={isFavorite(movie)} onToggleFavorite={toggleFavorite} onBuy={openCheckout} />)}</div> : <div className="flex min-h-[300px] flex-col items-center justify-center text-center text-neutral-500"><SearchX className="mb-4 h-12 w-12" /><p className="font-outfit text-xl text-neutral-300">No encontramos ese título</p><p className="mt-2 text-sm">Prueba con otro nombre, género o palabra clave.</p></div>}
        </main>
      ) : (
        <>
          <HeroCarousel key={profile} movies={kidsRows?.[0].movies ?? featured} ranking={ranking} paused={Boolean(videoMovie || selectedMovie)} favorites={activeFavorites} onPlay={playMovie} onMoreInfo={showDetails} onToggleFavorite={toggleFavorite} />
          <main className="relative z-10 -mt-8 flex min-w-0 flex-col gap-8 px-4 pb-20 md:-mt-12 md:gap-10 md:px-12">
            {useTmdb && <ContentRow id="estrenos" title="Estrenos" movies={premieres.filter(({ id }) => !cinemaIds.has(id))} onMoreInfo={showDetails} favorites={activeFavorites} onToggleFavorite={toggleFavorite} />}
            {(kidsRows ?? sections).map(({ id, category, movies }) => <Fragment key={id}>
              {movies.length > 0 && (id === 'anime'
                ? <RankedRow id={id} title={category} movies={movies} onMoreInfo={showDetails} />
                : <ContentRow title={category} movies={movies} id={id} onMoreInfo={showDetails} favorites={activeFavorites} onToggleFavorite={toggleFavorite} onBuy={openCheckout} onPlans={id === 'cine' && profile === 'adult' ? () => setMembershipFlow('catalog') : undefined} />)}
              {profile === 'adult' && id === 'colecciones' && visibleRanking.length > 0 && <RankedRow title="Top 10 en Películas y Series" movies={visibleRanking} onMoreInfo={showDetails} />}
            </Fragment>)}
            {profile === 'adult' && <PlatformsBanner />}
            {activeFavorites.length > 0 ? <ContentRow title={`Mi Lista (${activeFavorites.length})`} movies={activeFavorites} id="milista" onMoreInfo={showDetails} favorites={activeFavorites} onToggleFavorite={toggleFavorite} /> : <section id="milista" className="rounded-xl border border-white/10 p-6"><h2 className="font-heading text-lg font-bold">Mi Lista</h2><p className="mt-2 text-sm text-neutral-400">Añade tus favoritos para encontrarlos aquí.</p></section>}
          </main>
        </>
      )}
      {catalog.tmdbEnabled && <footer aria-label="Créditos" className="mt-auto bg-gradient-to-b from-ink to-black px-4 pb-6 pt-8 text-center">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <span className="font-heading text-base font-black tracking-tight text-primary">STREAMFLIX</span>
          <span aria-hidden="true" className="text-neutral-600">–</span>
          <a className="rounded-sm p-1 focus-visible:outline focus-visible:outline-white" href="https://www.themoviedb.org"><img src="/tmdb-logo.svg" alt="TMDB" className="w-16" /></a>
        </div>
        <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-neutral-400">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </footer>}
      {selectedMovie && <MovieDetailsModal key={selectedMovie.id} title={selectedMovie.title} movie={detailMovie && canWatch(detailMovie, profile) ? detailMovie : null} loading={detailLoading} useTmdb={useTmdb} kidsProfile={profile === 'kids'} tmdbEnabled={catalog.tmdbEnabled} onClose={closeDetails} onPlay={(movie, episode) => { closeDetails(); playMovie(movie, episode); }} isFavorite={isFavorite(detailMovie)} onToggleFavorite={toggleFavorite}
        purchased={Boolean(detailMovie?.cinemaOnly && ownsTitle(detailMovie))} cinemaAccess={Boolean(detailMovie?.cinemaOnly && canPlayCinema(detailMovie))}
        canBuy={Boolean(detailMovie && canBuyTitle(detailMovie))} individualPrice={catalog.cinemaPrices.individual} onBuy={openCheckout} />}
      </>}
      {account?.profile === 'adult' && !showHistory && (membershipFlow
        ? <CheckoutDialog key="membership" cinemaTitles={cinemaTitles} canSkip={membershipFlow === 'onboarding'}
            prices={catalog.cinemaPrices} onClose={() => setMembershipFlow(null)} onBuy={completeCheckout} />
        : checkoutMovie && canBuyTitle(checkoutMovie) && <CheckoutDialog key={checkoutMovie.id} title={checkoutMovie.title} cinemaTitles={cinemaTitles}
            prices={catalog.cinemaPrices} onClose={() => setCheckoutMovie(null)} onBuy={(payment) => completeCheckout(payment, checkoutMovie.id)} />)}
      {showHistory && <AccountDialog onClose={() => setShowHistory(false)} />}
    </div>
  );
}
