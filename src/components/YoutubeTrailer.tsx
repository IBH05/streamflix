import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface YoutubePlayer {
  mute(): void;
  unMute(): void;
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
}

interface YoutubeApi {
  Player: new (element: HTMLIFrameElement, config: { events: {
    onReady: (event: { target: YoutubePlayer }) => void;
    onAutoplayBlocked: (event: { target: YoutubePlayer }) => void;
    onStateChange: (event: { data: number }) => void;
    onError: () => void;
  } }) => YoutubePlayer;
}

let youtubeApi: Promise<YoutubeApi> | undefined;

function loadYoutubeApi() {
  const youtube = window as Window & { YT?: YoutubeApi; onYouTubeIframeAPIReady?: () => void };
  if (youtube.YT?.Player) return Promise.resolve(youtube.YT);
  if (!youtubeApi) {
    youtubeApi = new Promise<YoutubeApi>((resolve, reject) => {
      const script = document.createElement('script');
      const previous = youtube.onYouTubeIframeAPIReady;
      const fail = () => {
        window.clearTimeout(timer);
        youtube.onYouTubeIframeAPIReady = previous;
        script.remove();
        youtubeApi = undefined;
        reject(new Error('Reproductor de YouTube no disponible'));
      };
      const timer = window.setTimeout(fail, 8000);
      youtube.onYouTubeIframeAPIReady = () => {
        if (!youtube.YT?.Player) return fail();
        window.clearTimeout(timer);
        youtube.onYouTubeIframeAPIReady = previous;
        previous?.();
        resolve(youtube.YT);
      };
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = fail;
      document.head.append(script);
    });
  }
  return youtubeApi;
}

interface Props {
  videoKey: string;
  title: string;
  backdropUrl?: string;
  blendWithDetails?: boolean;
  fillScreen?: boolean;
  controlsVisible?: boolean;
  kidsProfile?: boolean;
  onUnavailable: () => void;
}

export function YoutubeTrailer({ videoKey, title, backdropUrl, blendWithDetails = false, fillScreen = false, controlsVisible = true, kidsProfile = false, onUnavailable }: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YoutubePlayer | null>(null);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    if (!viewport.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio <= 0.5) return;
      setStarted(true);
      observer.disconnect();
    }, { threshold: 0.51 });
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = mount.current;
    if (!started || !container) return;
    let disposed = false;
    let retriedMuted = false;
    let instance: YoutubePlayer | undefined;
    setReady(false);
    setMuted(false);
    setPlaying(false);
    setEnded(false);

    const url = new URL(`https://www.youtube-nocookie.com/embed/${videoKey}`);
    url.search = new URLSearchParams({ controls: '0', playsinline: '1', fs: '0', rel: '0', enablejsapi: '1', origin: window.location.origin }).toString();
    const frame = document.createElement('iframe');
    frame.src = url.toString();
    frame.title = `Tráiler de ${title}`;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture';
    frame.className = 'block h-full w-full border-0';
    if (kidsProfile) {
      frame.allow = 'autoplay; encrypted-media';
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.classList.add('pointer-events-none');
    }
    container.append(frame);

    const fail = () => { if (!disposed) onUnavailable(); };
    const timer = window.setTimeout(fail, 12000);
    loadYoutubeApi().then((api) => {
      if (disposed) return;
      instance = new api.Player(frame, { events: {
        onReady: ({ target }) => {
          if (disposed) return;
          window.clearTimeout(timer);
          player.current = target;
          target.unMute();
          target.playVideo();
          setReady(true);
        },
        onAutoplayBlocked: ({ target }) => {
          if (disposed || retriedMuted) return;
          retriedMuted = true;
          target.mute();
          setMuted(true);
          target.playVideo();
        },
        onStateChange: ({ data }) => {
          if (disposed) return;
          if (data === 0 || data === 1 || data === 2) setPlaying(data === 1);
          if (data === 0 || data === 1) setEnded(data === 0);
        },
        onError: fail,
      } });
    }).catch(fail);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      player.current = null;
      if (instance) instance.destroy();
      frame.remove();
    };
  }, [started, videoKey, title, kidsProfile, onUnavailable]);

  const toggleAudio = () => {
    if (!player.current) return;
    if (muted) player.current.unMute();
    else player.current.mute();
    setMuted(!muted);
    if (muted) player.current.playVideo();
  };

  return <div className={`min-w-0 bg-black ${fillScreen ? 'flex flex-1 flex-col' : 'overflow-hidden'}`}>
    <div ref={viewport} className={`relative min-h-[200px] w-full ${fillScreen ? 'flex-1' : 'aspect-video'}`}>
      {!started && backdropUrl && <img src={backdropUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      <div ref={mount} className="absolute inset-0" />
      {kidsProfile && ended && <div aria-hidden="true" className="absolute inset-0 bg-black">
        {backdropUrl && <img src={backdropUrl} alt="" className="h-full w-full object-cover" />}
      </div>}
    </div>
    {(ready || blendWithDetails || fillScreen) && <div className={`flex min-h-11 shrink-0 justify-end gap-1 px-3 py-1 transition-opacity duration-150 focus-within:opacity-100 ${controlsVisible ? 'opacity-100' : 'opacity-0'} ${blendWithDetails ? 'bg-gradient-to-b from-black to-[#101010]' : ''}`}>
      {ready && (blendWithDetails || kidsProfile) && <button type="button" aria-label={playing ? 'Pausar tráiler' : 'Reproducir tráiler'} onClick={() => {
        if (playing) player.current?.pauseVideo();
        else player.current?.playVideo();
      }} className="rounded-md p-2 text-neutral-300 hover:bg-white/10 hover:text-white">
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>}
      {ready && <button type="button" aria-label={muted ? 'Activar audio del tráiler' : 'Silenciar tráiler'} onClick={toggleAudio} className="rounded-md p-2 text-neutral-300 hover:bg-white/10 hover:text-white">
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>}
    </div>}
  </div>;
}
