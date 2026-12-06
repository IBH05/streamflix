import { Clapperboard } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fetchCatalog } from '../data/catalog-api';
import type { SeriesEpisode, SeriesSeason } from '../types/movie';

export function TmdbEpisodes({ id, seasons }: { id: string; seasons: SeriesSeason[] }) {
  const section = useRef<HTMLElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [season, setSeason] = useState(seasons[0].number);
  const [result, setResult] = useState<{ season: number; episodes: SeriesEpisode[] | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const current = result?.season === season ? result : null;

  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShouldLoad(true);
        observer.disconnect();
      }
    }, { rootMargin: '120px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!shouldLoad) return;
    const controller = new AbortController();
    fetchCatalog<SeriesEpisode[]>(`/titles/${encodeURIComponent(id)}/seasons/${season}`, controller.signal)
      .then((episodes) => { if (!controller.signal.aborted) setResult({ season, episodes }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ season, episodes: null }); });
    return () => controller.abort();
  }, [shouldLoad, id, season, attempt]);

  return <section ref={section} aria-label="Temporadas y episodios" className="mx-4 mb-6 rounded-xl border border-white/10 p-4 sm:mx-6 md:mx-8">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <h3 className="font-outfit text-lg font-bold">Temporadas y episodios</h3>
      <label className="ml-auto flex max-w-full items-center gap-2 text-sm font-medium">
        <span className="text-neutral-300">Temporada</span>
        <select value={season} onChange={(event) => setSeason(Number(event.target.value))} className="rounded-lg border border-white/15 bg-neutral-900 px-3 py-2">
          {seasons.map(({ number, episodeCount }) => <option key={number} value={number}>{number} · {episodeCount} {episodeCount === 1 ? 'episodio' : 'episodios'}</option>)}
        </select>
      </label>
    </div>
    {shouldLoad && !current && <p role="status" className="mt-4 text-sm text-neutral-400">Cargando episodios…</p>}
    {current?.episodes === null && <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
      <p role="alert">No se pudieron cargar los episodios.</p>
      <button type="button" onClick={() => { setResult(null); setAttempt((value) => value + 1); }} className="font-semibold underline">Reintentar</button>
    </div>}
    {current?.episodes?.length === 0 && <p className="mt-4 text-sm text-neutral-400">Esta temporada aún no tiene episodios publicados en TMDB.</p>}
    {Boolean(current?.episodes?.length) && <ol className="mt-4 space-y-4">
      {current?.episodes?.map((episode) => <li key={episode.number} className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-[160px_1fr]">
        <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-white/5">
          {episode.imageUrl ? <img src={episode.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Clapperboard aria-hidden="true" className="text-neutral-500" />}
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold">{episode.number}. {episode.title}</h3>
          <div className="mt-1 flex flex-wrap gap-3 text-xs text-neutral-400">
            {episode.airDate && <time dateTime={episode.airDate}>{new Date(`${episode.airDate}T00:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</time>}
            {Boolean(episode.duration) && <span>{episode.duration} min</span>}
          </div>
          {episode.description ? <>
            {episode.descriptionLanguage === 'en' && <p className="mt-2 text-xs text-neutral-400">Sinopsis en inglés</p>}
            <p lang={episode.descriptionLanguage} className="mt-1 text-sm leading-relaxed text-neutral-300">{episode.description}</p>
        </> : <p className="mt-1 text-sm text-neutral-400">Sinopsis no disponible.</p>}
        </div>
      </li>)}
    </ol>}
  </section>;
}
