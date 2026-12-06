import { ArrowUpRight } from 'lucide-react';
import type { Movie, WatchAvailability } from '../types/movie';

const labels: Record<WatchAvailability['groups'][number]['type'], string> = {
  flatrate: 'Suscripción',
  free: 'Gratis',
  ads: 'Con anuncios',
  rent: 'Renta',
  buy: 'Compra',
};

const directLinks: Record<string, Partial<Record<'Netflix' | 'Disney+' | 'Crunchyroll', string>>> = {
  'tmdb-tv-66732': { Netflix: 'https://www.netflix.com/mx/title/80057281' },
  'tmdb-tv-113988': { Netflix: 'https://www.netflix.com/mx/title/81287562' },
  'tmdb-tv-1396': { Netflix: 'https://www.netflix.com/mx/title/70143836' },
  'tmdb-tv-94605': { Netflix: 'https://www.netflix.com/mx/title/81435684' },
  'tmdb-tv-83880': { Netflix: 'https://www.netflix.com/mx/title/80049832' },
  'tmdb-movie-1895': { 'Disney+': 'https://www.disneyplus.com/es-mx/browse/entity-eb1e2c5f-69bf-4240-a61f-7ffc4e0311b3' },
  'tmdb-tv-126308': { 'Disney+': 'https://www.disneyplus.com/es-mx/browse/entity-5422a5f9-e4f1-475e-9217-65e8249388d0' },
  'tmdb-tv-136315': { 'Disney+': 'https://www.disneyplus.com/es-mx/browse/entity-05eb6a8e-90ed-4947-8c0b-e6536cbddd5f' },
  'tmdb-tv-95479': { Crunchyroll: 'https://www.crunchyroll.com/es/series/GRDV0019R/jujutsu-kaisen' },
};

function providerUrl(id: number, name: string, movie: Movie) {
  const direct = directLinks[movie.tmdbId ?? movie.id];
  const title = encodeURIComponent(movie.title);
  if (id === 8 || id === 1796) return direct?.Netflix ?? `https://www.netflix.com/search?q=${title}`;
  if (id === 337) return direct?.['Disney+'] ?? 'https://www.disneyplus.com/es-mx';
  if (id === 283) return direct?.Crunchyroll ?? `https://www.crunchyroll.com/search?q=${title}`;
  if (id === 1899 || id === 384) return 'https://www.hbomax.com/mx/es';
  if ([2, 350].includes(id)) return 'https://tv.apple.com/mx';
  if (id === 167) return 'https://www.clarovideo.com/mexico';
  if (id === 531) return 'https://www.paramountplus.com/mx';
  if (id === 10 || /amazon|prime video/i.test(name)) return `https://www.primevideo.com/search?phrase=${title}`;
  return undefined;
}

export function WatchProviders({ movie }: { movie: Movie }) {
  const { availability } = movie;
  return <section className="mx-4 mb-6 rounded-xl border border-white/10 p-4 sm:mx-6 md:mx-8">
    <h3 className="font-outfit text-lg font-bold">Dónde ver en México</h3>
    {availability ? <>
      <dl className="mt-3 space-y-3">
        {availability.groups.map(({ type, providers }) => <div key={type} className="grid gap-2 sm:grid-cols-[7rem_1fr] sm:items-start">
          <dt className="text-sm font-medium text-neutral-300">{labels[type]}</dt>
          <dd><ul className="flex flex-wrap gap-2">
            {providers.map(({ id, name, logoUrl }) => {
              const official = providerUrl(id, name, movie);
              const href = official ?? availability.link;
              const contents = <>
                {logoUrl && <img src={logoUrl} alt="" loading="lazy" className="h-6 w-6 rounded" />}
                {name}
              </>;
              return <li key={id} className="rounded-lg bg-white/5 text-xs">
                {href ? <a href={href} aria-label={official ? name : `Ver opciones para ${name} en TMDB`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-white/10 focus-visible:outline focus-visible:outline-white">
                  {contents}<ArrowUpRight size={14} aria-hidden="true" className="shrink-0 text-neutral-400" />
                </a> : <span className="inline-flex items-center gap-2 px-2 py-1">{contents}</span>}
              </li>;
            })}
          </ul></dd>
        </div>)}
      </dl>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
        <p>Disponibilidad proporcionada por JustWatch.</p>
        {availability.link && <a href={availability.link} target="_blank" rel="noopener noreferrer" className="font-semibold text-neutral-200 underline">Ver opciones en TMDB</a>}
      </div>
    </> : <p className="mt-2 text-sm text-neutral-400">TMDB no informa plataformas para este título en México.</p>}
  </section>;
}
