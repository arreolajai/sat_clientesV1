import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { FirmSettings } from '../types/fiscal';
import { hashPassword } from '../utils/passwordHash';

interface LockScreenProps {
  settings: FirmSettings;
  onUnlock: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ settings, onUnlock }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lock = settings.accessLock;
    if (!lock?.enabled || !lock.passwordHash || !lock.salt) {
      onUnlock();
      return;
    }

    if (!password) {
      setError('Ingresa tu contraseña de acceso.');
      return;
    }

    setChecking(true);
    setError(null);
    try {
      const candidate = await hashPassword(password, lock.salt);
      if (candidate === lock.passwordHash) {
        setPassword('');
        onUnlock();
      } else {
        setError('Contraseña incorrecta. Intenta de nuevo.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="flex flex-col items-center text-center">
          {settings.logoDataUrl ? (
            <img
              src={settings.logoDataUrl}
              alt="Logo"
              className="h-16 w-16 rounded-2xl border border-slate-200 bg-white object-contain p-1.5 shadow-sm dark:border-slate-700"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400 shadow-sm dark:bg-emerald-600 dark:text-white">
              <ShieldCheck className="h-9 w-9" />
            </div>
          )}

          <h1 className="mt-4 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            {settings.firmName || 'Control SAT'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {settings.firmSubtitle || 'Cumplimiento Fiscal'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Lock className="h-3.5 w-3.5 text-emerald-600" />
            <span>Acceso protegido con contraseña</span>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresa tu contraseña"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-4 pr-10 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label="Mostrar u ocultar contraseña"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {settings.accessLock?.hint && (
            <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
              Pista: <span className="font-medium">{settings.accessLock.hint}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={checking}
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {checking ? 'Verificando...' : 'Desbloquear'}
          </button>
        </form>
      </div>
    </div>
  );
};
