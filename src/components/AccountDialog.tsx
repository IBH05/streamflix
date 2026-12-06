import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { accountRequest, priceLabel, type Purchase } from '../data/account-api';

export function AccountDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
    const controller = new AbortController();
    accountRequest<Purchase[]>('/purchases', undefined, 'GET', controller.signal)
      .then(setPurchases).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, []);

  return <dialog ref={dialog} aria-label="Historial de compras" onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="soft-scrollbar m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-white/15 bg-[#151515] p-5 text-white shadow-2xl backdrop:bg-black/75 sm:p-7">
    <div className="mb-5 flex items-center justify-between gap-4">
      <h2 className="font-outfit text-2xl font-bold">Historial de compras</h2>
      <button type="button" onClick={onClose} aria-label="Cerrar historial" className="rounded-full p-2 hover:bg-white/10"><X size={20} /></button>
    </div>
    {error && <p role="alert" className="mb-4 text-sm text-red-300">{error}</p>}
    {purchases ? purchases.length ? <ul className="divide-y divide-white/10">
      {purchases.map((purchase) => <li key={purchase.id} className="flex items-center justify-between gap-4 py-3 text-sm">
        <div>
          <p className="font-semibold">{purchase.title}</p>
          <time dateTime={purchase.createdAt} className="text-xs text-neutral-400">{new Date(purchase.createdAt).toLocaleDateString('es-MX')}</time>
          {purchase.expiresAt && <p className="mt-1 text-xs text-neutral-400">Vence el <time dateTime={purchase.expiresAt}>{new Date(purchase.expiresAt).toLocaleDateString('es-MX')}</time></p>}
        </div>
        <span className="shrink-0">{priceLabel(purchase.amountCents)} MXN</span>
      </li>)}
    </ul> : <p className="text-sm text-neutral-400">Aún no tienes compras simuladas.</p> : !error && <p role="status">Cargando historial…</p>}
  </dialog>;
}
