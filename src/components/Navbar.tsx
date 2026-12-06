import { ChevronDown, Menu, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ProfileMenu } from './ProfileMenu';
import { NotificationsMenu } from './NotificationsMenu';
import type { Profile } from '../data/profiles';
import type { Account } from '../data/account-api';

interface NavbarProps {
  onSearch: (query: string) => void;
  searchValue: string;
  genre: string;
  genres: string[];
  onGenre: (genre: string) => void;
  myListCount: number;
  profile: Profile;
  account: Account;
  onProfileChange: (profile: Profile, pin?: string) => Promise<void>;
  onHistory: () => void;
  onLogout: () => Promise<void>;
}

const navigation = [
  ['inicio', 'Inicio'], ['cine', 'Cine'], ['colecciones', 'Colecciones'], ['peliculas', 'Películas'],
  ['series', 'Series'], ['anime', 'Anime'], ['milista', 'Mi Lista'],
];
const kidsNavigation = [
  ['inicio', 'Inicio'], ['colecciones', 'Para descubrir'], ['peliculas', 'Películas'],
  ['series', 'Series'], ['milista', 'Mi Lista'],
];

export function Navbar({ onSearch, searchValue, genre, genres, onGenre, myListCount, profile, account, onProfileChange, onHistory, onLogout }: NavbarProps) {
  const links = profile === 'kids' ? kidsNavigation : navigation;
  const [isScrolled, setIsScrolled] = useState(false);
  const [panel, setPanel] = useState<'menu' | 'search' | null>(null);
  const root = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 36);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (panel === 'search') searchInput.current?.focus();
    if (!panel) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setPanel(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setPanel(null);
      (panel === 'search' ? searchButton : menuButton).current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [panel]);

  const navigate = (id: string) => {
    setPanel(null);
    onSearch('');
    onGenre('');
    window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return <header ref={root} data-solid={isScrolled || panel !== null} className="navbar-surface fixed inset-x-0 top-0 z-40 isolate">
    <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between gap-2 px-4 md:px-8">
      <a href="#inicio" onClick={(event) => { event.preventDefault(); navigate('inicio'); }} className="shrink-0 font-heading text-xl font-black tracking-tight text-primary sm:text-2xl">STREAMFLIX</a>
      <nav aria-label="Navegación principal" className="hidden items-center gap-6 text-sm font-semibold text-neutral-300 xl:flex">
        {links.map(([id, label]) => <a key={id} href={`#${id}`} onClick={(event) => { event.preventDefault(); navigate(id); }} className="rounded py-2 hover:text-white focus-visible:outline focus-visible:outline-white">{label}{id === 'milista' && <span className="ml-1.5 text-xs text-neutral-500">{myListCount}</span>}</a>)}
      </nav>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <button ref={menuButton} type="button" aria-label={panel === 'menu' ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={panel === 'menu'} aria-controls="navigation-panel" onClick={() => setPanel(panel === 'menu' ? null : 'menu')} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 xl:hidden">{panel === 'menu' ? <X size={21} /> : <Menu size={21} />}</button>
        <button ref={searchButton} type="button" aria-label="Buscar" aria-expanded={panel === 'search'} aria-controls="search-panel" onClick={() => setPanel(panel === 'search' ? null : 'search')} className={`flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 ${searchValue || genre ? 'text-red-400' : ''}`}><Search size={21} /></button>
        <div className="hidden xl:block"><NotificationsMenu profile={profile} /></div>
        <div onClickCapture={() => setPanel(null)}><ProfileMenu profile={profile} account={account} onChange={onProfileChange} onHistory={onHistory} onLogout={onLogout} /></div>
      </div>
    </div>
    {panel === 'menu' && <div id="navigation-panel" className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-white/10 p-4 xl:hidden">
      <nav aria-label="Navegación móvil" className="mx-auto grid max-w-screen-sm gap-1">
        {links.map(([id, label]) => <a key={id} href={`#${id}`} onClick={(event) => { event.preventDefault(); navigate(id); }} className="flex min-h-12 items-center justify-between rounded-xl px-4 text-sm font-semibold text-neutral-200 hover:bg-white/10">{label}{id === 'milista' && <span className="rounded-full bg-white/10 px-2 py-1 text-xs">{myListCount}</span>}</a>)}
        <div className="mt-2 flex items-center justify-between border-t border-white/10 px-4 pt-3 text-sm text-neutral-400"><span>Notificaciones</span><NotificationsMenu profile={profile} /></div>
      </nav>
    </div>}
    {panel === 'search' && <form id="search-panel" role="search" onSubmit={(event) => { event.preventDefault(); searchInput.current?.blur(); }} className="mx-auto flex max-w-screen-sm items-center gap-2 px-4 pb-4">
      <div className="relative min-w-0 flex-1">
        <Search size={18} className="pointer-events-none absolute left-4 top-3.5 text-neutral-400" />
        <input ref={searchInput} type="search" aria-label="Buscar películas o series" value={searchValue} maxLength={120} onChange={(event) => onSearch(event.target.value)} placeholder="Buscar…" className="h-12 w-full rounded-full border border-white/15 bg-white/10 pl-11 pr-4 text-base text-white outline-none focus:border-white/60" />
      </div>
      <div className={`relative w-[45%] max-w-52 rounded-full border bg-neutral-900 transition ${genre ? 'border-red-500/60 text-red-100' : 'border-white/20 text-neutral-200 hover:border-white/40'}`}>
        <SlidersHorizontal aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 hidden -translate-y-1/2 sm:block" />
        <select aria-label="Género" value={genre} onChange={(event) => onGenre(event.target.value)} className="h-12 w-full cursor-pointer appearance-none truncate rounded-full bg-transparent pl-3 pr-8 text-xs font-semibold outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400 sm:pl-9 sm:text-sm">
          <option value="" className="bg-neutral-900 text-white">Todos los géneros</option>
          {genres.map((option) => <option key={option} value={option} className="bg-neutral-900 text-white">{option}</option>)}
        </select>
        <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
      </div>
      <button type="button" aria-label="Cerrar búsqueda" onClick={() => { onSearch(''); onGenre(''); setPanel(null); searchButton.current?.focus(); }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10"><X size={20} /></button>
    </form>}
  </header>;
}
