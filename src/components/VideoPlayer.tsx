import { ArrowLeft, Maximize, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EpisodeSelection, Movie } from '../types/movie';
import { useMovieDetails } from '../hooks/useMovieDetails';
import { YoutubeTrailer } from './YoutubeTrailer';

interface VideoPlayerProps { movie: Movie; episode?: EpisodeSelection; onBack: () => void; }

export function VideoPlayer({ movie, episode, onBack, useTmdb, kidsProfile }: VideoPlayerProps & { useTmdb: boolean; kidsProfile: boolean }) {
  const { movie: details, loading } = useMovieDetails(useTmdb && !movie.youtubeTrailer ? movie.id : undefined, useTmdb);
  const current = details ?? movie;
  const [youtubeUnavailable, setYoutubeUnavailable] = useState(false);
  const handleYoutubeUnavailable = useCallback(() => setYoutubeUnavailable(true), []);
  const trailer = youtubeUnavailable ? undefined : current.youtubeTrailer;
  const showRemote = loading || Boolean(trailer);
  const screen = useRef<HTMLDivElement>(null);
  const { visible, reveal } = usePlaybackControls(showRemote);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  useEffect(() => {
    if (!showRemote) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onBack(); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [showRemote, onBack]);

  if (!showRemote) return <LocalVideoPlayer movie={current} episode={episode} onBack={onBack} />;
  return <div ref={screen} role="region" aria-label={`Reproductor de ${current.title}`} className="soft-scrollbar fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-black" onPointerMove={reveal} onPointerDown={reveal} onFocusCapture={reveal}>
    <header className={`flex shrink-0 items-center gap-3 px-3 py-2 transition-opacity duration-150 focus-within:opacity-100 sm:px-6 ${visible || loading ? 'opacity-100' : 'opacity-0'}`}>
      <button type="button" onClick={onBack} aria-label="Volver al catálogo" className="flex shrink-0 items-center gap-2 rounded-md p-1 font-semibold hover:text-red-300"><ArrowLeft size={20} /><span className="hidden sm:inline">Volver al catálogo</span></button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-neutral-300">{current.title}</p>
        {episode && <p role="status" className="text-xs text-neutral-400">Simulación de temporada {episode.season} · Episodio {episode.episode}</p>}
      </div>
      <button type="button" aria-label="Pantalla completa" className="shrink-0 rounded-md p-2 hover:bg-white/10" onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        else void screen.current?.requestFullscreen?.().catch(() => {});
      }}><Maximize size={18} /></button>
    </header>
    {trailer ? <YoutubeTrailer videoKey={trailer.key} title={current.title} backdropUrl={current.backdropUrl} fillScreen controlsVisible={visible} kidsProfile={kidsProfile} onUnavailable={handleYoutubeUnavailable} /> : <p role="status" className="my-auto text-center">Cargando tráiler…</p>}
  </div>;
}

function usePlaybackControls(enabled = true) {
  const [visible, setVisible] = useState(true);
  const timer = useRef<number | undefined>(undefined);

  const reveal = useCallback(() => {
    setVisible(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setVisible(false), 1500);
  }, []);

  useEffect(() => {
    if (enabled) reveal();
    return () => window.clearTimeout(timer.current);
  }, [enabled, reveal]);

  return { visible, reveal };
}

function LocalVideoPlayer({ movie, episode, onBack }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trailerUrl = movie.trailerUrl;
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(.8);
  const [muted, setMuted] = useState(false);
  const { visible, reveal } = usePlaybackControls();
  const controlsClass = `transition-opacity duration-150 focus-within:opacity-100 ${visible ? 'opacity-100' : 'opacity-0'}`;

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setPlaying(false));
    else video.pause();
    reveal();
  }, [reveal]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onBack();
      if (event.code === 'Space' && !(event.target instanceof HTMLElement && event.target.closest('button, input'))) {
        event.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack, togglePlay]);

  const seek = (seconds: number) => {
    if (videoRef.current) videoRef.current.currentTime = Math.max(0, Math.min(duration, videoRef.current.currentTime + seconds));
  };
  const changeVolume = (value: number) => {
    setVolume(value);
    setMuted(false);
    if (videoRef.current) {
      videoRef.current.volume = value;
      videoRef.current.muted = false;
    }
  };
  const toggleAudio = () => {
    if (videoRef.current) videoRef.current.muted = !muted;
    setMuted(!muted);
  };
  const format = (seconds: number) => `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

  return <div role="region" aria-label={`Reproductor de ${movie.title}`} className="fixed inset-0 z-[60] flex items-center justify-center bg-black" onPointerMove={reveal} onPointerDown={reveal} onFocusCapture={reveal}>
    {(!trailerUrl || failed) && <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-xl font-bold">{failed ? 'No se pudo cargar el tráiler' : 'Tráiler no disponible'}</p>
      <p className="text-sm text-neutral-400">{movie.title}</p>
      <button onClick={onBack} className="rounded-full bg-white px-5 py-2 font-semibold text-black">Volver al catálogo</button>
    </div>}
    {trailerUrl && !failed && <>
      <video ref={videoRef} src={encodeURI(trailerUrl)} autoPlay playsInline
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)}
        onClick={togglePlay} onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => { setDuration(event.currentTarget.duration); event.currentTarget.volume = volume; }}
        onEnded={() => setPlaying(false)} className="h-full w-full cursor-pointer object-contain" />
      <div className={`absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/90 to-transparent p-5 md:p-8 ${controlsClass}`}>
        <button onClick={onBack} className="flex items-center gap-2 text-sm font-semibold hover:text-red-400"><ArrowLeft size={20} />Volver al catálogo</button>
        <span className="hidden font-outfit font-bold md:block">Tráiler · {movie.title}</span>
        <span className="w-5" />
      </div>
      {episode && <div role="status" className="absolute inset-x-4 top-20 mx-auto max-w-xl rounded-xl border border-white/20 bg-black/75 px-4 py-3 text-center text-sm">
        <p className="font-semibold">{movie.title} · Temporada {episode.season} · Episodio {episode.episode}</p>
        <p className="mt-1 text-xs text-neutral-300">Simulación de episodio · Reproduciendo el tráiler de la serie</p>
      </div>}
      <div className={`absolute inset-x-0 bottom-0 space-y-3 bg-gradient-to-t from-black/95 via-black/50 to-transparent p-5 md:p-8 ${controlsClass}`}>
        <div className="flex items-center gap-3">
          <input aria-label="Progreso" type="range" min="0" max={duration || 1} step="0.1" value={currentTime} onChange={(event) => {
            const time = Number(event.target.value);
            setCurrentTime(time);
            if (videoRef.current) videoRef.current.currentTime = time;
          }} className="h-1.5 w-full accent-red-600" />
          <span className="shrink-0 text-xs text-neutral-300">{format(currentTime)} / {format(duration)}</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-5">
            <button aria-label={playing ? 'Pausar' : 'Reproducir'} onClick={togglePlay}>{playing ? <Pause /> : <Play className="fill-white" />}</button>
            <button aria-label="Retroceder 10 segundos" onClick={() => seek(-10)}><RotateCcw className="h-5 w-5" /></button>
            <button aria-label="Avanzar 10 segundos" onClick={() => seek(10)}><RotateCw className="h-5 w-5" /></button>
            <div className="flex items-center gap-2">
              <button aria-label={muted ? 'Activar sonido' : 'Silenciar'} onClick={toggleAudio}>{muted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>
              <input aria-label="Volumen" type="range" min="0" max="1" step=".05" value={muted ? 0 : volume} onChange={(event) => changeVolume(Number(event.target.value))} className="w-20 accent-red-600" />
            </div>
          </div>
          <button aria-label="Pantalla completa" onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
            else void document.documentElement.requestFullscreen?.().catch(() => {});
          }}><Maximize className="h-5 w-5" /></button>
        </div>
      </div>
    </>}
  </div>;
}
