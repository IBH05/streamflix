import type { Movie } from '../types/movie';
import type { Account, CinemaPrices } from './account-api';

export interface Catalog {
  tmdbEnabled: boolean;
  account: Account | null;
  cinemaPrices: CinemaPrices;
  sections: { id: string; category: string }[];
  titles: { movie: Movie; sectionId: string | null; featuredPosition: number | null; rank: number | null }[];
}

export async function fetchCatalog<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/catalog${path}`, { signal });
  if (!response.ok) throw new Error(`El catálogo devolvió HTTP ${response.status}`);
  return response.json();
}
