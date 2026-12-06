import { ArrowLeft, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { Account } from '../data/account-api';
import { useCarousel } from '../hooks/useCarousel';
import type { Movie } from '../types/movie';
import { AccountForm } from './AccountForm';
import { CarouselControls } from './CarouselControls';
import heroStyles from './HeroBanner.module.css';
import styles from './WelcomePage.module.css';

interface PreviewRow {
  type: 'top' | 'series' | 'anime' | 'cinema';
  title: string;
  movies: Movie[];
}

const clipSeconds = 34;
const mediaButton = 'grid h-9 w-9 shrink-0 place-items-center rounded-full text-white transition hover:bg-white/15 focus-visible:outline focus-visible:outline-white';

export function WelcomePage({ trailers, fallback, rows, onAuthenticated }: {
  trailers: Movie[];
  fallback?: string;
  rows: PreviewRow[];
  onAuthenticated: (account: Account, registered: boolean) => Promise<void>;
}) {
  const [mode, setMode] = useState<'login' | 'register' | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [authPending, setAuthPending] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pauseRequested, setPauseRequested] = useState(false);
  const [muted, setMuted] = useState(true);
  const [hasFrame, setHasFrame] = useState(false);
  const [clipIndex, setClipIndex] = useState(0);
  const [failedClips, setFailedClips] = useState<string[]>([]);
  const video = useRef<HTMLVideoElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLElement>(null);
  const explore = useRef<HTMLButtonElement>(null);
  const previewId = useId();
  const clips = trailers.filter((movie) => !failedClips.includes(movie.id));
  const clip = clips[clipIndex % clips.length];
  const trailerStart = clip?.trailerStartSeconds ?? 0;
  const trailerUrl = clip?.trailerUrl;
  const framing = clip?.heroTrailerFraming;
  const previewVisible = showPreview && !mode;
  const activePanel = mode ? 'account' : previewVisible ? 'preview' : null;
  const trailerStyle = {
    '--hero-zoom': framing?.zoom ?? 1,
    '--hero-position': framing?.position ?? '50% 50%',
    '--hero-zoom-mobile': framing?.mobile?.zoom ?? framing?.zoom ?? 1,
    '--hero-position-mobile': framing?.mobile?.position ?? framing?.position ?? '50% 50%',
  } as CSSProperties;

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setMotionAllowed(!preference.matches);
      if (preference.matches) {
        setPlaying(false);
        setHasFrame(false);
      }
    };
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!activePanel) return;
    if (activePanel === 'preview') preview.current?.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 1023px)').matches) {
      panel.current?.scrollIntoView({ behavior: motionAllowed ? 'smooth' : 'instant', block: 'start' });
    }
  }, [activePanel, motionAllowed]);

  const playVideo = (element: HTMLVideoElement) => {
    const source = element.src;
    void element.play().catch((error: DOMException) => {
      if (!element.isConnected || element.src !== source || error.name !== 'NotAllowedError' || element.muted) return;
      element.muted = true;
      setMuted(true);
      void element.play().catch(() => {});
    });
  };

  const moveClip = (step: number) => {
    if (clips.length < 2) return;
    video.current?.pause();
    setHasFrame(false);
    setClipIndex((index) => (index + step + clips.length) % clips.length);
  };

  const closeForm = () => {
    setMode(null);
    requestAnimationFrame(() => explore.current?.focus());
  };

  return <main className={`${styles.page} relative isolate flex min-h-dvh flex-col bg-[#08090b]`}>
    <div className={styles.media} aria-hidden="true">
      {fallback && <img src={fallback} alt="" className={styles.poster} />}
      {trailerUrl && motionAllowed && <video ref={video} style={trailerStyle}
        src={`${encodeURI(trailerUrl)}#t=${trailerStart}`} muted={muted} autoPlay={!pauseRequested} playsInline disablePictureInPicture preload="metadata"
        onLoadedMetadata={(event) => {
          const element = event.currentTarget;
          element.currentTime = trailerStart;
          if (!pauseRequested) playVideo(element);
        }}
        onLoadedData={() => setHasFrame(true)}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          if (!event.currentTarget.paused && event.currentTarget.currentTime >= trailerStart + clipSeconds) {
            if (clips.length > 1) moveClip(1);
            else event.currentTarget.currentTime = trailerStart;
          }
        }}
        onEnded={(event) => {
          if (clips.length > 1) moveClip(1);
          else {
            event.currentTarget.currentTime = trailerStart;
            playVideo(event.currentTarget);
          }
        }}
        onError={() => {
          setPlaying(false);
          setHasFrame(false);
          if (clip) setFailedClips((failed) => [...failed, clip.id]);
        }}
        className={`${heroStyles.trailer} ${styles.video} ${hasFrame ? styles.frameVisible : ''}`} />}
      <div className={`${styles.shade} ${activePanel ? styles.shadePreview : ''}`} />
    </div>
    <header className="relative z-10 flex items-center justify-between gap-3 px-6 py-6 md:px-12 lg:px-14">
      <span className="font-heading text-2xl font-black tracking-tight text-primary md:text-3xl">STREAMFLIX</span>
      <div className="flex items-center gap-2 sm:gap-3">
        <button type="button" disabled={authPending} onClick={() => setMode('login')}
          className="rounded-md border border-white/30 bg-black/40 px-3 py-2 text-sm font-semibold text-white transition hover:border-white hover:bg-white/10 disabled:opacity-50 sm:px-4">
          Iniciar sesión
        </button>
      </div>
    </header>
    <div className={styles.layout}>
      <div className="relative z-10 min-w-0">
        <div className={styles.appear}>
          <h1 className={`${styles.headline} text-balance font-outfit text-4xl font-black leading-[1.02] sm:text-6xl`}>Películas, series y <br className="hidden 2xl:block" />estrenos de cine</h1>
          <p className="mt-5 max-w-lg text-pretty text-base leading-relaxed text-neutral-200 sm:text-lg">Explora el catálogo y mira los tráileres. En Solo en cine puedes comprar un título o elegir una membresía.</p>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button type="button" disabled={authPending} onClick={() => setMode('register')}
            className="flex w-fit items-center gap-3 rounded-md bg-primary px-5 py-3 font-bold transition hover:bg-red-600 disabled:opacity-50">Crear cuenta <ArrowRight size={19} aria-hidden="true" /></button>
          <button ref={explore} type="button" disabled={authPending} aria-expanded={previewVisible} aria-controls={previewId} onClick={() => {
            setMode(null);
            setShowPreview(!previewVisible);
          }}
            className="flex w-fit items-center gap-2 rounded-md px-2 py-2 text-sm font-semibold text-neutral-200 transition hover:bg-white/10 disabled:opacity-50">
            {previewVisible ? 'Ocultar la vista previa' : 'Explorar el catálogo'}
            <ChevronDown size={17} aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${previewVisible ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>
      <div ref={panel} className={styles.panel} hidden={!activePanel}>
        {mode && <div key={mode} className={`${styles.appear} ${styles.accountPanel} rounded-2xl border border-white/15 bg-black/70 p-5 shadow-2xl backdrop-blur-md sm:p-7`}>
          <button type="button" disabled={authPending} onClick={closeForm}
            className="mb-5 flex items-center gap-2 rounded text-sm font-semibold text-neutral-300 hover:text-white disabled:opacity-50"><ArrowLeft size={16} aria-hidden="true" /> Volver</button>
          <AccountForm mode={mode} onChangeMode={setMode} busy={authPending} onBusyChange={setAuthPending}
            onAuthenticated={async (account, registered) => {
              await onAuthenticated(account, registered);
              setMode(null);
            }} />
        </div>}
        <section ref={preview} id={previewId} hidden={!previewVisible} tabIndex={-1} aria-label="Vista previa del catálogo" className={styles.preview}>
          {previewVisible && rows.map((row, index) => <CatalogPreviewRow key={row.title} row={row} index={index} />)}
        </section>
      </div>
    </div>
    {trailerUrl && motionAllowed && <div role="group" aria-label="Tráilers de portada" className={styles.mediaControls}>
      {clips.length > 1 && <button type="button" className={mediaButton} aria-label="Tráiler anterior" onClick={() => moveClip(-1)}><ChevronLeft size={17} aria-hidden="true" /></button>}
      <button type="button" className={mediaButton} aria-label={playing ? 'Pausar video de portada' : 'Reproducir video de portada'} onClick={() => {
        const element = video.current;
        if (!element) return;
        setPauseRequested(!element.paused);
        if (element.paused) playVideo(element);
        else element.pause();
      }}>{playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}</button>
      <button type="button" className={mediaButton} aria-label={muted ? 'Activar sonido del tráiler' : 'Silenciar tráiler'} onClick={() => {
        const element = video.current;
        if (!element) return;
        element.muted = !element.muted;
        setMuted(element.muted);
        if (!element.muted && !pauseRequested && element.paused) playVideo(element);
      }}>{muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}</button>
      {clips.length > 1 && <button type="button" className={mediaButton} aria-label="Siguiente tráiler" onClick={() => moveClip(1)}><ChevronRight size={17} aria-hidden="true" /></button>}
    </div>}
  </main>;
}

function CatalogPreviewRow({ row, index }: { row: PreviewRow; index: number }) {
  const id = useId();
  const { rowRef, canPrevious, canNext, scroll } = useCarousel(row.movies.length);
  const ranked = row.type === 'top' || row.type === 'anime';
  return <section aria-label={row.title} data-row={row.type} className={`${styles.appear} min-w-0`} style={{ animationDelay: `${index * 75}ms` }}>
    <div className="mb-1 flex items-center justify-between gap-3">
      <h2 className="font-outfit text-lg font-bold leading-tight text-white xl:text-xl">{row.title}</h2>
      <CarouselControls title={row.title} controls={id} canPrevious={canPrevious} canNext={canNext} onScroll={scroll} />
    </div>
    <div id={id} ref={rowRef} role="group" aria-label={`Títulos de ${row.title}`} tabIndex={0}
      style={{ '--fade-start': canPrevious ? '2.5rem' : '0.75rem', '--fade-end': canNext ? '2.5rem' : '0.75rem' } as CSSProperties}
      className={`${styles.track} scrollbar-hide flex snap-x snap-mandatory overflow-x-auto py-1 focus-visible:outline focus-visible:outline-white`}>
      {row.movies.map((movie, position) => <div key={movie.id} className="flex shrink-0 snap-start items-center">
        {ranked && <span aria-label={`Puesto ${position + 1}`} role="img" className={styles.rank}>{position + 1}</span>}
        <figure className={`${styles.card} relative aspect-video overflow-hidden rounded-lg border border-white/20 bg-surface-card`}>
          {movie.thumbnailUrl && <img src={movie.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent px-2 pb-2 pt-5 text-xs font-semibold leading-tight text-white">
            <span className="line-clamp-2">{movie.title}</span>
          </figcaption>
        </figure>
      </div>)}
    </div>
  </section>;
}
