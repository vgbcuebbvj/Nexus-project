import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  HardDrive,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal() {
  const {
    user,
    authConfigured,
    authModalOpen,
    syncState,
    closeAuthModal,
    signInWithPassword,
    signUpWithPassword,
    signOut,
    manualSync,
  } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retryStatus, setRetryStatus] = useState('');
  const [error, setError] = useState('');
  const [canRetry, setCanRetry] = useState(false);
  const [notice, setNotice] = useState('');

  const inFlightRef = useRef(false);
  const abortRef = useRef(null);

  // Закрытие по Esc + корректная отмена незавершённого запроса при закрытии модалки
  useEffect(() => {
    if (!authModalOpen) {
      abortRef.current?.abort();
      abortRef.current = null;
      return undefined;
    }

    const onKey = (e) => {
      if (e.key === 'Escape') {
        abortRef.current?.abort();
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, closeAuthModal]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!authModalOpen) return null;

  const executeSubmit = async () => {
    // Жёсткая защита от повторной отправки (двойной клик / Enter)
    if (inFlightRef.current || submitting) return;
    if (!email.trim() || password.length < 6) return;

    inFlightRef.current = true;
    setSubmitting(true);
    setError('');
    setCanRetry(false);
    setNotice('');
    setRetryStatus('');

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const options = {
      signal: controller.signal,
      onRetry: (attemptNum, total) => {
        setRetryStatus(`Повторная попытка подключения (${attemptNum}/${total})…`);
      },
    };

    try {
      if (mode === 'login') {
        await signInWithPassword(email, password, options);
        setPassword('');
        setNotice('Вход выполнен! Данные синхронизируются в фоне…');
      } else {
        const res = await signUpWithPassword(email, password, options);
        setPassword('');
        if (res?.session) {
          setNotice('Аккаунт создан! Локальные данные переносятся в фоне…');
        } else {
          setNotice(
            'Аккаунт создан! Проверьте почту и перейдите по ссылке подтверждения, затем войдите.',
          );
        }
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setError(err?.message || 'Не удалось выполнить операцию.');
      setCanRetry(Boolean(err?.isNetworkError));
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      inFlightRef.current = false;
      setSubmitting(false);
      setRetryStatus('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    executeSubmit();
  };

  const handleSignOut = async () => {
    if (inFlightRef.current || submitting) return;
    inFlightRef.current = true;
    setError('');
    setCanRetry(false);
    setNotice('');
    setSubmitting(true);
    try {
      await signOut();
      setNotice('Вы вышли из аккаунта. Локальная копия данных сохранена в браузере.');
    } catch (err) {
      setError(err?.message || 'Не удалось выйти из аккаунта.');
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    abortRef.current?.abort();
    closeAuthModal();
  };

  const lastSyncLabel = syncState.lastSyncedAt
    ? new Date(syncState.lastSyncedAt).toLocaleTimeString('ru-RU')
    : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Аккаунт NEXUS"
    >
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-slate-950/92 p-5 text-slate-100 shadow-2xl shadow-black/70 backdrop-blur-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-lg">
              {user ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Cloud className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white truncate">
                {user ? 'Аккаунт и синхронизация' : 'Вход в NEXUS Cloud'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {user
                  ? 'Ваши данные привязаны к профилю Supabase'
                  : 'Необязательно — хаб работает и без входа через localStorage'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Закрыть окно"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!authConfigured ? (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/12 p-3.5 text-xs text-amber-100 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-amber-200">
              <HardDrive className="w-4 h-4 shrink-0" />
              Supabase не настроен
            </div>
            <p className="text-amber-100/90 leading-relaxed">
              Задайте <code className="font-mono">VITE_SUPABASE_URL</code> и{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> в переменных
              окружения, чтобы включить облачный вход. Сейчас все данные сохраняются
              локально в браузере.
            </p>
          </div>
        ) : user ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Mail className="w-4 h-4 shrink-0 text-sky-300" />
                <span className="truncate text-sm font-medium text-white">
                  {user.email}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">Статус синхронизации:</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    syncState.status === 'synced'
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : syncState.status === 'syncing'
                        ? 'border-sky-400/35 bg-sky-500/15 text-sky-200'
                        : syncState.status === 'error'
                          ? 'border-rose-500/30 bg-rose-500/15 text-rose-200'
                          : 'border-white/12 bg-white/[0.06] text-slate-300'
                  }`}
                >
                  {syncState.status === 'synced' && <CheckCircle2 className="w-3 h-3" />}
                  {syncState.status === 'syncing' && (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  )}
                  {syncState.status === 'error' && <AlertCircle className="w-3 h-3" />}
                  {syncState.status === 'synced'
                    ? 'Синхронизировано'
                    : syncState.status === 'syncing'
                      ? 'Синхронизация…'
                      : syncState.status === 'error'
                        ? 'Ошибка'
                        : 'localStorage'}
                </span>
              </div>

              {lastSyncLabel && (
                <p className="text-[11px] text-slate-400">
                  Последняя синхронизация: <span className="font-mono">{lastSyncLabel}</span>
                </p>
              )}

              {syncState.error && (
                <div className="space-y-2 rounded-xl border border-rose-500/25 bg-rose-500/12 px-2.5 py-2 text-[11px] text-rose-200">
                  <p>{syncState.error}</p>
                  <button
                    type="button"
                    onClick={manualSync}
                    disabled={syncState.status === 'syncing'}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300/35 bg-rose-500/20 px-2 py-1 text-[10px] font-semibold text-white transition hover:bg-rose-500/35 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Повторить синхронизацию
                  </button>
                </div>
              )}
            </div>

            <div className="text-[11px] leading-relaxed text-slate-400">
              Синхронизируются: заметки, выбранные виджеты, порядок, пресеты и размеры
              сетки, избранное карт, а также громкость и автозатухание звука.
            </div>

            {notice && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3 py-2 text-xs text-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={manualSync}
                disabled={syncState.status === 'syncing'}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-55"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    syncState.status === 'syncing' ? 'animate-spin' : ''
                  }`}
                />
                Синхронизировать сейчас
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={submitting}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:border-rose-400/35 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-55"
              >
                <LogOut className="w-3.5 h-3.5" />
                Выйти
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-black/25 p-1 text-xs">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setMode('login');
                  setError('');
                  setCanRetry(false);
                  setNotice('');
                }}
                className={`rounded-lg py-1.5 font-medium transition disabled:opacity-50 ${
                  mode === 'login'
                    ? 'bg-sky-500/30 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Вход
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setMode('signup');
                  setError('');
                  setCanRetry(false);
                  setNotice('');
                }}
                className={`rounded-lg py-1.5 font-medium transition disabled:opacity-50 ${
                  mode === 'signup'
                    ? 'bg-sky-500/30 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Регистрация
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  required
                  disabled={submitting}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/12 bg-black/35 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Пароль
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    disabled={submitting}
                    autoComplete={
                      mode === 'login' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Минимум 6 символов"
                    className="w-full rounded-xl border border-white/12 bg-black/35 py-2 pl-3 pr-9 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {retryStatus && (
                <div className="flex items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/12 px-3 py-2 text-xs text-sky-200">
                  <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                  <span>{retryStatus}</span>
                </div>
              )}

              {error && (
                <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  {canRetry && (
                    <button
                      type="button"
                      onClick={executeSubmit}
                      disabled={submitting}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300/35 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-500/35 disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Повторить
                    </button>
                  )}
                </div>
              )}

              {notice && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3 py-2 text-xs text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-950/40 transition hover:bg-sky-500 disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'login' ? 'Войти в аккаунт' : 'Создать аккаунт'}
              </button>
            </form>

            <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] leading-relaxed text-slate-400">
              При первом входе ваши локальные заметки, пресеты, размеры сетки,
              избранное карт и настройки звука автоматически перенесутся в ваш
              облачный профиль.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
