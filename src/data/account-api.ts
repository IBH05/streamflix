import type { Profile } from './profiles';
import type { Movie } from '../types/movie';

export type CheckoutPlan = 'individual' | 'monthly' | 'annual';
export type PaymentMethod = 'credit' | 'debit';
export type CinemaPrices = Record<CheckoutPlan, number>;

export interface CheckoutPayment {
  plan: CheckoutPlan;
  paymentMethod: PaymentMethod;
  requestId: string;
}

export interface Account {
  id: string;
  email: string;
  profile: Profile;
  hasPin: boolean;
  favoriteIds: string[];
  externalFavorites: Movie[];
  purchasedIds: string[];
  membershipExpiresAt: string | null;
}

export interface Purchase {
  id: string;
  title: string;
  amountCents: number;
  createdAt: string;
  expiresAt: string | null;
}

export const priceLabel = (cents: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(cents / 100);

export async function accountRequest<T>(path: string, body?: object, method = body ? 'POST' : 'GET', signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/account${path}`, {
    method,
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ?? 'No se pudo completar la solicitud.');
  return data;
}
