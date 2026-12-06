import { Wifi } from 'lucide-react';
import { useState } from 'react';
import type { PaymentMethod } from '../data/account-api';
import styles from './DemoPaymentCard.module.css';

const inputClass = 'mt-1.5 w-full min-w-0 rounded-lg border border-white/15 bg-black/35 px-3 py-2.5 text-base text-white placeholder:text-neutral-500 focus-visible:outline focus-visible:outline-red-400';

export function DemoPaymentCard({ method }: { method: PaymentMethod }) {
  const [number, setNumber] = useState('');
  const [holder, setHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [securityCode, setSecurityCode] = useState('');
  const cardNumber = number.padEnd(16, '•').match(/.{4}/g)?.join(' ');

  return <div className={`${styles.layout} mt-5 grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-6`}>
    <div aria-hidden="true" data-demo-card data-method={method} className={styles.scene}>
      <div className={styles.card}>
        <div className={`${styles.face} ${styles.front}`}>
          <div className={styles.brand}>
            <span>STREAMFLIX</span>
            <span>{method === 'credit' ? 'Crédito' : 'Débito'}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className={styles.chip} />
            <Wifi size={19} className="rotate-90 text-white/55" />
          </div>
          <div data-card-number className={styles.number}>{cardNumber}</div>
          <div className={styles.details}>
            <div className="min-w-0">
              <div className={styles.label}>Titular</div>
              <div data-card-holder className="truncate uppercase">{holder.trim() || 'Nombre del titular'}</div>
            </div>
            <div>
              <div className={styles.label}>Vence</div>
              <div data-card-expiry>{expiry || 'MM/AA'}</div>
            </div>
          </div>
        </div>
        <div className={`${styles.face} ${styles.back}`}>
          <div className={styles.stripe} />
          <div className={styles.signature}>
            <span className={styles.label}>CVV</span>
            <span data-card-code>{'*'.repeat(securityCode.length) || '•••'}</span>
          </div>
          <span className={styles.backBrand}>STREAMFLIX</span>
        </div>
      </div>
    </div>

    <div className="grid min-w-0 grid-cols-2 gap-3">
      <label className="col-span-2 text-sm font-medium text-neutral-200">
        Número de tarjeta
        <input type="text" inputMode="numeric" autoComplete="off" required maxLength={19}
          pattern="[0-9]{4}( [0-9]{4}){3}" title="Escribe los 16 dígitos de la tarjeta de demostración."
          placeholder="0000 0000 0000 0000" value={number.match(/.{1,4}/g)?.join(' ') ?? ''}
          onChange={(event) => setNumber(event.target.value.replace(/\D/g, '').slice(0, 16))} className={inputClass} />
      </label>
      <label className="col-span-2 text-sm font-medium text-neutral-200">
        Nombre del titular
        <input type="text" autoComplete="off" required maxLength={64} placeholder="Nombre y apellido" value={holder}
          onChange={(event) => {
            const { value } = event.currentTarget;
            event.currentTarget.setCustomValidity(value && !value.trim() ? 'Escribe el nombre del titular.' : '');
            setHolder(value);
          }} className={inputClass} />
      </label>
      <label className="flex min-w-0 flex-col justify-end text-sm font-medium text-neutral-200">
        Vencimiento
        <input type="text" inputMode="numeric" autoComplete="off" required maxLength={5} pattern="(0[1-9]|1[0-2])/[0-9]{2}"
          title="Usa el formato MM/AA." placeholder="MM/AA" value={expiry}
          onChange={(event) => {
            const input = event.currentTarget;
            const digits = input.value.replace(/\D/g, '').slice(0, 4);
            const next = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
            const now = new Date();
            const year = Number(digits.slice(2));
            const month = Number(digits.slice(0, 2));
            const expired = digits.length === 4 && month >= 1 && month <= 12 &&
              (year < now.getFullYear() % 100 || (year === now.getFullYear() % 100 && month < now.getMonth() + 1));
            input.setCustomValidity(expired ? 'La fecha de vencimiento ya pasó.' : '');
            setExpiry(next);
          }} className={inputClass} />
      </label>
      <label className="flex min-w-0 flex-col justify-end text-sm font-medium text-neutral-200">
        Código de seguridad (CVV)
        <input type="password" inputMode="numeric" autoComplete="off" required minLength={3} maxLength={4}
          pattern="[0-9]{3,4}" title="Escribe 3 o 4 dígitos." placeholder="•••" value={securityCode}
          onChange={(event) => setSecurityCode(event.target.value.replace(/\D/g, '').slice(0, 4))} className={`${inputClass} ${styles.securityField}`} />
      </label>
    </div>
  </div>;
}
