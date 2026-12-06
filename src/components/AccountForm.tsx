import { CircleAlert } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { accountRequest, type Account } from '../data/account-api';

export function AccountForm({ mode, onChangeMode, busy, onBusyChange, onAuthenticated }: {
  mode: 'login' | 'register';
  onChangeMode: (mode: 'login' | 'register') => void;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onAuthenticated: (account: Account, registered: boolean) => Promise<void>;
}) {
  const email = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const registering = mode === 'register';
  const title = registering ? 'Crear cuenta' : 'Iniciar sesión';

  useEffect(() => { email.current?.focus({ preventScroll: true }); }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    onBusyChange(true);
    setError('');
    try {
      const account = await accountRequest<Account>(registering ? '/register' : '/login', {
        email: data.get('email'), password: data.get('password'),
      });
      await onAuthenticated(account, registering);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo abrir la sesión.');
    } finally {
      onBusyChange(false);
    }
  };

  return <form aria-label={title} onSubmit={submit} className="space-y-4">
    <h1 className="font-outfit text-3xl font-bold sm:text-4xl">{title}</h1>
    <label className="block text-sm">Correo electrónico
      <input ref={email} name="email" type="email" autoComplete="email" required maxLength={254}
        className="mt-2 w-full rounded-lg border border-white/20 bg-white/5 px-3 py-3 text-white focus-visible:outline focus-visible:outline-red-400" />
    </label>
    <label className="block text-sm">Contraseña
      <input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={8} maxLength={128}
        className="mt-2 w-full rounded-lg border border-white/20 bg-white/5 px-3 py-3 text-white focus-visible:outline focus-visible:outline-red-400" />
    </label>
    {error && <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-400/20 bg-red-950/40 px-3 py-2.5 text-sm text-red-200">
      <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />{error}
    </p>}
    <button type="submit" disabled={busy} className="w-full rounded-md bg-primary px-4 py-3 font-bold transition hover:bg-red-600 disabled:opacity-60">{busy ? 'Un momento…' : title}</button>
    <button type="button" disabled={busy} onClick={() => onChangeMode(registering ? 'login' : 'register')}
      className="rounded text-sm text-neutral-300 underline underline-offset-4 hover:text-white">{registering ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button>
  </form>;
}
