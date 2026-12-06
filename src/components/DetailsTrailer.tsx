import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { Movie } from '../types/movie';
import { YoutubeTrailer } from './YoutubeTrailer';

export function DetailsTrailer({ movie, kidsProfile }: { movie: Movie; kidsProfile: boolean }) {
  const [youtubeUnavailable, setYoutubeUnavailable] = useState(false);
  const handleUnavailable = useCallback(() => setYoutubeUnavailable(true), []);
  if (movie.youtubeTrailer && !youtubeUnavailable) {
    return <YoutubeTrailer videoKey={movie.youtubeTrailer.key} title={movie.title} backdropUrl={movie.backdropUrl} blendWithDetails kidsProfile={kidsProfile} onUnavailable={handleUnavailable} />;
  }
  return <>
    <LocalTrailer movie={movie} />
    {youtubeUnavailable && movie.youtubeTrailer && !movie.trailerUrl && (kidsProfile
      ? <p role="status" className="mx-4 mt-3 text-sm text-neutral-300">El avance no está disponible en este momento.</p>
      : <a href={`https://www.youtube.com/watch?v=${movie.youtubeTrailer.key}`} target="_blank" rel="noopener noreferrer" className="mx-4 mt-3 inline-block text-sm font-semibold underline">Abrir tráiler en YouTube</a>)}
  </>;
}

function LocalTrailer({ movie }: { movie: Movie }) {
  const url = movie.trailerUrl;
  const start = movie.trailerStartSeconds ?? 0;
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let disposed = false;
    const play = async () => {
      try { await video.play(); }
      catch (error) {
        if (disposed || !(error instanceof DOMException) || error.name !== 'NotAllowedError') return;
        video.muted = true;
        setMuted(true);
        try { await video.play(); } catch { /* Keep the poster visible. */ }
      }
      if (disposed) video.pause();
    };
    void play();
    return () => { disposed = true; video.pause(); };
  }, [url]);
  return <div className="relative aspect-video overflow-hidden bg-black">
    {movie.backdropUrl && <img src={movie.backdropUrl} alt="" className="h-full w-full object-cover" />}
    {url && <>
      <video ref={ref} src={`${encodeURI(url)}#t=${start}`} playsInline muted={muted} preload="metadata" aria-hidden="true"
        onLoadedMetadata={(event) => { event.currentTarget.currentTime = start; }}
        onPlaying={() => setPlaying(true)} onEnded={() => setPlaying(false)} onError={() => setPlaying(false)}
        className={`pointer-events-none absolute inset-0 h-full w-full object-contain transition-opacity duration-700 ${playing ? 'bg-black opacity-100' : 'opacity-0'}`} />
      <button type="button" aria-label={muted ? 'Activar audio del tráiler' : 'Silenciar tráiler'} aria-pressed={muted}
        onClick={() => { const video = ref.current; if (video) { video.muted = !video.muted; setMuted(video.muted); } }}
        className="absolute bottom-4 right-4 z-10 rounded-full border border-white/30 bg-black/45 p-2.5 text-white hover:bg-black/80">
        {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
      </button>
    </>}
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[#101010]" />
  </div>;
}
