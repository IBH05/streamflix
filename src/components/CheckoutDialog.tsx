import { ArrowLeft, CreditCard, Film, Ticket, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { priceLabel, type CheckoutPayment, type CheckoutPlan, type CinemaPrices, type PaymentMethod } from '../data/account-api';
import type { Movie } from '../types/movie';
import { DemoPaymentCard } from './DemoPaymentCard';

const memberships = [
  { id: 'monthly', label: 'Membresía mensual', period: 'por mes', description: 'Desbloquea todas las películas de Solo en cine durante un mes.' },
  { id: 'annual', label: 'Membresía anual', period: 'por año', description: 'Desbloquea todas las películas de Solo en cine durante un año.' },
] satisfies { id: CheckoutPlan; label: string; period: string; description: string }[];

export function CheckoutDialog({ title, cinemaTitles, canSkip, prices, onClose, onBuy }: {
  title?: string;
  cinemaTitles: Movie[];
  canSkip?: boolean;
  prices: CinemaPrices;
  onClose: () => void;
  onBuy: (payment: CheckoutPayment) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stepTitle = useRef<HTMLLegendElement>(null);
  const pendingPayment = useRef<CheckoutPayment | null>(null);
  const isMembership = title === undefined;
  const [step, setStep] = useState<'plan' | 'payment'>(isMembership ? 'plan' : 'payment');
  const [plan, setPlan] = useState<CheckoutPlan | null>(isMembership ? null : 'individual');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('credit');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selected = memberships.find(({ id }) => id === plan);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => { stepTitle.current?.focus(); }, [step]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!plan) return;
    if (step === 'plan') { setStep('payment'); return; }
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (pendingPayment.current?.plan !== plan || pendingPayment.current.paymentMethod !== paymentMethod) {
        pendingPayment.current = { plan, paymentMethod, requestId: crypto.randomUUID() };
      }
      await onBuy(pendingPayment.current);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo confirmar la compra.');
    } finally {
      setBusy(false);
    }
  };

  return <dialog ref={dialog} aria-labelledby="checkout-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    className={`soft-scrollbar m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-white/15 bg-[#171717] p-0 text-white shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm ${step === 'payment' ? 'max-w-[52rem]' : 'max-w-3xl'}`}>
    <div className="p-5 sm:p-7">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h2 id="checkout-title" className="font-heading text-2xl font-bold">{isMembership ? 'Planes de Solo en cine' : 'Compra simulada'}</h2>
          {title && <p className="mt-1 text-sm text-neutral-300">{title}</p>}
        </div>
        <button type="button" aria-label="Cerrar compra" disabled={busy} onClick={onClose} className="rounded-full p-2 hover:bg-white/10 disabled:opacity-50"><X size={20} /></button>
      </div>
      <form autoComplete="off" onSubmit={submit}>
        {step === 'plan' ? <fieldset key="plan">
          <legend ref={stepTitle} tabIndex={-1} className="mb-4 font-semibold">Elige tu plan</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {memberships.map(({ id, label, period, description }) => <label key={id} className="relative cursor-pointer">
              <input type="radio" name="plan" value={id} checked={plan === id} onChange={() => setPlan(id)} className="peer sr-only" />
              <span className="flex h-full flex-col gap-2 rounded-xl border border-white/15 bg-neutral-900 p-4 peer-checked:border-red-400 peer-checked:bg-red-950/40 peer-focus-visible:ring-2 peer-focus-visible:ring-white">
                <Ticket size={20} className="text-red-400" aria-hidden="true" />
                <span className="text-sm font-bold">{label}</span>
                <span><strong>{priceLabel(prices[id])} MXN</strong> <span className="text-xs text-neutral-400">{period}</span></span>
                <span className="text-xs leading-relaxed text-neutral-300">{description}</span>
              </span>
            </label>)}
          </div>
          {cinemaTitles.length > 0 && <section aria-label="Películas incluidas" className="mt-6 border-t border-white/10 pt-5">
            <h3 className="mb-3 flex items-center gap-2 font-outfit font-semibold"><Film size={17} aria-hidden="true" className="text-red-400" /> Películas incluidas</h3>
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {cinemaTitles.slice(0, 6).map((movie) => <li key={movie.id} className="relative isolate flex aspect-[4/3] min-w-0 items-end overflow-hidden rounded-xl border border-white/15 bg-neutral-900 sm:aspect-[16/10]">
                {movie.thumbnailUrl && <img src={movie.thumbnailUrl} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />}
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/40 to-transparent" />
                <p className="text-pretty px-2.5 pb-2.5 text-xs font-bold leading-snug text-white drop-shadow-md sm:px-3 sm:pb-3 sm:text-sm">{movie.title}</p>
              </li>)}
            </ul>
          </section>}
        </fieldset> : <fieldset key="payment" disabled={busy}>
          <legend ref={stepTitle} tabIndex={-1} className="mb-2 font-semibold">Datos de la tarjeta</legend>
          <p className="mb-4 text-sm text-neutral-300">Usa datos ficticios. La simulación no genera cargos.</p>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {([{ id: 'credit', label: 'Crédito' }, { id: 'debit', label: 'Débito' }] as const).map(({ id, label }) => <label key={id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 px-3 py-2.5 has-[:checked]:border-red-400 has-[:checked]:bg-red-950/40">
              <input type="radio" name="payment" value={id} checked={paymentMethod === id} onChange={() => setPaymentMethod(id)} className="accent-red-500" />
              <CreditCard size={20} aria-hidden="true" /> <span className="text-sm font-semibold">{label}</span>
            </label>)}
          </div>
          <DemoPaymentCard method={paymentMethod} />
          <div className="mt-4 flex flex-wrap justify-between gap-2 rounded-lg bg-white/5 p-4 text-sm">
            <span>{selected?.label ?? 'Compra individual'}</span>{plan && <strong>{priceLabel(prices[plan])} MXN</strong>}
          </div>
        </fieldset>}
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          {isMembership && step === 'payment' && <button type="button" disabled={busy} onClick={() => { setStep('plan'); setError(''); }} className="mr-auto flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-white/10"><ArrowLeft size={16} /> Volver</button>}
          {canSkip && <button type="button" disabled={busy} onClick={onClose} className="rounded-md px-3 py-2 text-sm font-semibold hover:bg-white/10">Continuar sin plan</button>}
          <button type="submit" disabled={busy || !plan} className="rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50">
            {step === 'plan' ? 'Continuar' : busy ? 'Registrando…' : 'Confirmar compra simulada'}
          </button>
        </div>
      </form>
    </div>
  </dialog>;
}
