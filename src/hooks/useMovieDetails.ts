import { useEffect, useState } from 'react';
import { fetchCatalog } from '../data/catalog-api';
import type { Movie } from '../types/movie';

export function useMovieDetails(id: string | undefined, useTmdb: boolean) {
  const path = id ? `/titles/${encodeURIComponent(id)}${useTmdb ? '?source=all' : ''}` : '';
  const [result, setResult] = useState<{ path: string; movie: Movie | null } | null>(null);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    fetchCatalog<Movie>(path, controller.signal)
      .then((movie) => { if (!controller.signal.aborted) setResult({ path, movie }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ path, movie: null }); });
    return () => controller.abort();
  }, [path]);

  const current = result?.path === path ? result : null;
  return { movie: current?.movie ?? null, loading: Boolean(path && !current) };
}
