import { Check, Play, Plus, Ticket, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { priceLabel } from '../data/account-api';
import type { EpisodeSelection, Movie } from '../types/movie';
import { DetailsTrailer } from './DetailsTrailer';
import { SeriesEpisodes } from './SeriesEpisodes';
import { TmdbEpisodes } from './TmdbEpisodes';
import { WatchProviders } from './WatchProviders';

interface MovieDetailsModalProps {
  title: string;
  movie: Movie | null;
  loading: boolean;
  useTmdb: boolean;
  kidsProfile: boolean;
  tmdbEnabled: boolean;
  onClose: () => void;
  onPlay: (movie: Movie, episode?: EpisodeSelection) => void;
  isFavorite: boolean;
  onToggleFavorite: (movie: Movie) => void;
  purchased: boolean;
  cinemaAccess: boolean;
  canBuy: boolean;
  individualPrice: number;
  onBuy: (movie: Movie) => void;
}

export function MovieDetailsModal({ title, movie, loading, useTmdb, kidsProfile, tmdbEnabled, onClose, onPlay, isFavorite, onToggleFavorite, purchased, cinemaAccess, canBuy, individualPrice, onBuy }: MovieDetailsModalProps) {
  const [selection, setSelection] = useState<EpisodeSelection>({ season: 1, episode: 1 });
  const [pastPreview, setPastPreview] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const seasons = movie?.type === 'series' ? movie.seasons : undefined;
  const episodeSource = movie?.tmdbId && (useTmdb || (kidsProfile && tmdbEnabled))
    ? (kidsProfile ? movie.id : movie.tmdbId) : undefined;
  const localEpisodes = !episodeSource && !useTmdb && seasons?.length;
  const external = movie?.source === 'tmdb';
  const tmdbRating = external || (movie?.voteAverage !== undefined && !movie.matchRate);
  useEffect(() => { setSelection({ season: movie?.seasons?.[0]?.number ?? 1, episode: 1 }); }, [movie?.id]);
  useEffect(() => {
    const overflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKeyDown); };
  }, [onClose]);
  return <div role="dialog" aria-modal="true" aria-label={`Detalles de ${movie?.title ?? title}`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-md animate-fade-in sm:p-4">
    <button aria-label="Cerrar" onClick={onClose} className="absolute inset-0 cursor-default" />
    <div className="relative z-10 flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#151515] shadow-2xl animate-scale-in">
      <header className="relative z-20 flex shrink-0 justify-end bg-black px-2 py-0.5">
        <button type="button" aria-label="Cerrar detalles" onClick={onClose} className="rounded-full p-1.5 text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-white"><X className="h-5 w-5" /></button>
        {pastPreview && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full h-4 bg-gradient-to-b from-black to-transparent" />}
      </header>
      <div className="soft-scrollbar min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain" onScroll={(event) => {
        setPastPreview(Boolean(preview.current && event.currentTarget.scrollTop >= preview.current.offsetHeight));
      }}>
      {movie ? <>
      <div ref={preview}><DetailsTrailer key={movie.id} movie={movie} kidsProfile={kidsProfile} /></div>
      <div className="bg-gradient-to-b from-[#101010] to-[#151515] px-4 pt-2 sm:px-6 md:px-8">
        <h2 className="mb-3 break-words font-outfit text-2xl font-black sm:mb-4 sm:text-4xl">{movie.title}</h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {(!movie.cinemaOnly || cinemaAccess) && (movie.trailerUrl || movie.youtubeTrailer) &&
            <button type="button" onClick={() => onPlay(movie, localEpisodes ? selection : undefined)} className="flex items-center gap-2 rounded-md bg-white px-5 py-2.5 text-sm font-bold text-black hover:bg-neutral-200"><Play className="h-4 w-4 fill-black" />{localEpisodes ? `Reproducir T${selection.season} · E${selection.episode}` : 'Reproducir'}</button>}
          {(purchased || cinemaAccess) && <p role="status" className="text-sm font-semibold text-emerald-300">{purchased ? 'Compra registrada' : 'Incluida en tu plan'}</p>}
          {canBuy && <>
            <button type="button" onClick={() => onBuy(movie)} className="flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-red-600"><Ticket size={18} aria-hidden="true" /> Comprar</button>
            <span className="whitespace-nowrap text-sm font-semibold text-neutral-200">{priceLabel(individualPrice)} MXN</span>
          </>}
          {!movie.cinemaOnly && (
            <button aria-label={isFavorite ? 'Quitar de mi lista' : 'Añadir a mi lista'} onClick={() => onToggleFavorite(movie)} className={`rounded-md border p-2.5 ${isFavorite ? 'border-brand bg-brand/20 text-red-300' : 'border-white/30 text-white'}`}>{isFavorite ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}</button>
          )}
        </div>
      </div>
      <div className="grid gap-6 p-4 sm:p-6 md:grid-cols-[1.5fr_1fr] md:p-8">
        <div><div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
          {tmdbRating ? <span>TMDB{movie.voteAverage !== undefined && ` · ${movie.voteAverage.toFixed(1)}/10`}</span> : <span className="font-bold text-emerald-400">{movie.matchRate}% Coincidencia</span>}
          {(!tmdbRating || movie.rating !== 'Sin clasificar') && <span className="rounded border border-neutral-600 px-2 py-0.5">{movie.rating}</span>}
          {movie.year > 0 && <span className="text-neutral-400">{movie.year}</span>}
          {movie.durationOrSeasons && <span className="text-neutral-400">{movie.durationOrSeasons}</span>}
        </div><p className="text-sm leading-7 text-neutral-300">{movie.description}</p></div>
        <div className="space-y-3 border-l border-white/10 pl-5 text-xs text-neutral-300">
          {!movie.castMembers?.length && movie.cast.length > 0 && <p><span className="text-neutral-500">Reparto: </span>{movie.cast.join(', ')}</p>}
          {movie.director && <p><span className="text-neutral-500">{(external || movie.tmdbId) && movie.type === 'series' ? 'Creación: ' : 'Dirección: '}</span>{movie.director}</p>}
          {movie.genres.length > 0 && <p><span className="text-neutral-500">Géneros: </span>{movie.genres.join(', ')}</p>}
        </div>
      </div>
      {Boolean(movie.castMembers?.length) && <section className="mx-4 mb-6 sm:mx-6 md:mx-8">
        <h3 className="mb-3 font-outfit text-lg font-bold">Reparto</h3>
        <ul className="soft-scrollbar flex gap-3 overflow-x-auto overscroll-x-contain pb-3">
          {movie.castMembers?.map(({ id, name, character, imageUrl }, index) => <li key={`${id}-${index}`} className="w-24 shrink-0 text-xs">
            <div className="flex aspect-[2/3] items-center justify-center overflow-hidden rounded-lg bg-white/5">
              {imageUrl ? <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : <UserRound aria-hidden="true" className="text-neutral-500" />}
            </div>
            <p className="mt-2 font-semibold">{name}</p>
            {character && <p className="mt-1 text-neutral-400">{character}</p>}
          </li>)}
        </ul>
      </section>}
      {movie.tmdbId && <WatchProviders movie={movie} />}
      {seasons && Boolean(localEpisodes) && <SeriesEpisodes seasons={seasons} canPlay={Boolean(movie.trailerUrl || movie.youtubeTrailer)} selection={selection} onChange={setSelection} />}
      {movie.type === 'series' && (seasons?.length && episodeSource ? <TmdbEpisodes id={episodeSource} seasons={seasons} /> : useTmdb && <p className="mx-4 mb-6 text-sm text-neutral-400 sm:mx-6 md:mx-8">Temporadas de TMDB no disponibles.</p>)}
      </> : <p role={loading ? 'status' : 'alert'} className="p-8 pr-16">{loading ? 'Cargando ficha…' : 'No se pudo cargar la ficha.'}</p>}
      </div>
    </div>
  </div>;
}
