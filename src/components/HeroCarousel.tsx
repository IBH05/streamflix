import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Movie } from '../types/movie';
import { HeroBanner } from './HeroBanner';

interface Props {
  paused: boolean;
  movies: Movie[];
  ranking: Movie[];
  favorites: Movie[];
  onPlay: (movie: Movie) => void;
  onMoreInfo: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

export function HeroCarousel({ paused, favorites, movies, ranking, ...actions }: Props) {
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const move = (direction: number) => setIndex((current) => (current + direction + movies.length) % movies.length);
  useEffect(() => {
    if (paused || movies.length < 2) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % movies.length), 34000);
    return () => window.clearTimeout(timer);
  }, [index, paused, movies.length]);
  const movie = movies[index % movies.length];
  if (!movie) return null;
  return <div className="relative" role="region" aria-roledescription="carrusel" aria-label="Títulos destacados">
    <HeroBanner key={movie.id} movie={movie} rank={ranking.findIndex((item) => item.id === movie.id) + 1} paused={paused} muted={muted} onMutedChange={setMuted} isFavorite={favorites.some((item) => item.id === movie.id)} {...actions} />
    <div className="absolute bottom-14 right-4 z-20 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full border border-white/20 bg-black/40 px-2 py-1 backdrop-blur-md md:bottom-20 md:right-12">
      <button type="button" aria-label="Portada anterior" onClick={() => move(-1)} className="rounded-full p-2 hover:bg-white/20"><ChevronLeft size={20} /></button>
      {movies.map((slide, slideIndex) => <button key={slide.id} type="button" aria-label={`Mostrar ${slide.title}`} aria-current={index === slideIndex ? 'true' : undefined} onClick={() => setIndex(slideIndex)} className={`h-3 rounded-full transition-all ${index === slideIndex ? 'w-8 bg-primary' : 'w-3 bg-white/50 hover:bg-white'}`} />)}
      <button type="button" aria-label="Portada siguiente" onClick={() => move(1)} className="rounded-full p-2 hover:bg-white/20"><ChevronRight size={20} /></button>
    </div>
  </div>;
}
