import { LogIn, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthButton() {
  const { user, syncState, openAuthModal } = useAuth();

  if (!user) {
    return (
      <button
        type="button"
        onClick={openAuthModal}
        title="Войти в аккаунт для облачной синхронизации"
        aria-label="Войти в аккаунт"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-xs font-medium text-white transition hover:border-sky-300/40 hover:bg-sky-500/20 sm:h-8 sm:w-auto sm:gap-1.5 sm:px-2.5"
      >
        <LogIn className="w-3.5 h-3.5 text-sky-300" />
        <span className="hidden sm:inline">Войти</span>
      </button>
    );
  }

  const label = user.email ? user.email.split('@')[0] : 'Аккаунт';
  const initial = (label[0] || 'U').toUpperCase();
  const isSyncing = syncState.status === 'syncing';
  const isSynced = syncState.status === 'synced';
  const isError = syncState.status === 'error';

  return (
    <button
      type="button"
      onClick={openAuthModal}
      title={`${user.email || 'Аккаунт'} • ${
        isSyncing
          ? 'Синхронизация…'
          : isSynced
            ? 'Облако синхронизировано'
            : isError
              ? `Ошибка: ${syncState.error}`
              : 'Локальный кэш'
      }`}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-xs font-medium text-white transition hover:border-sky-300/40 hover:bg-white/[0.14] sm:h-8 sm:w-auto sm:gap-2 sm:pl-1 sm:pr-2.5"
    >
      <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-[10px] font-bold text-white shadow sm:h-6 sm:w-6 sm:text-[11px]">
        {initial}
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border border-slate-900 ${
            isSyncing
              ? 'bg-sky-300'
              : isSynced
                ? 'bg-emerald-400'
                : isError
                  ? 'bg-rose-400'
                  : 'bg-amber-300'
          }`}
        />
      </span>
      <span className="hidden sm:inline max-w-[96px] truncate">{label}</span>
      {isSyncing && <RefreshCw className="w-3 h-3 animate-spin text-sky-300" />}
    </button>
  );
}
