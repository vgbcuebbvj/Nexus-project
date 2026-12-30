import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  clearUserScopedCache,
  setCloudReadyUser,
} from '../lib/scopedStorage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

const AUTH_TIMEOUT_MS = 14_000;
const AUTH_MAX_RETRIES = 2;
const AUTH_RETRY_DELAYS_MS = [550, 1100];

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Запрос отменён', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Запрос отменён', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isNetworkAuthError(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  const status = Number(error?.status);
  if (status >= 400 && status < 500 && status !== 408) return false;
  return (
    msg.includes('err_network_changed') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('fetch failed') ||
    msg.includes('timeout') ||
    msg.includes('таймаут') ||
    error?.name === 'RetryableFetchError'
  );
}

function translateAuthError(error) {
  const msg = String(error?.message || '').trim();
  const lower = msg.toLowerCase();
  if (lower.includes('err_network_changed')) {
    return 'Сеть изменилась во время запроса, попробуйте ещё раз.';
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed')
  ) {
    return 'Сеть изменилась или соединение прервалось во время запроса, попробуйте ещё раз.';
  }
  if (lower.includes('timeout') || lower.includes('таймаут')) {
    return 'Сервер не ответил вовремя. Проверьте интернет и попробуйте ещё раз.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Неверный email или пароль.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Подтвердите email по ссылке из письма перед входом.';
  }
  if (lower.includes('user already registered')) {
    return 'Пользователь с таким email уже зарегистрирован.';
  }
  if (lower.includes('password should be at least')) {
    return 'Пароль должен содержать не менее 6 символов.';
  }
  if (lower.includes('unable to validate email')) {
    return 'Введите корректный email-адрес.';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Слишком много попыток. Подождите немного и попробуйте снова.';
  }
  return msg || 'Ошибка авторизации Supabase.';
}

function withTimeoutAndAbort(promise, timeoutMs, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Запрос отменён', 'AbortError'));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      const err = new Error('Таймаут запроса к серверу авторизации.');
      err.name = 'RetryableFetchError';
      reject(err);
    }, timeoutMs);

    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Запрос отменён', 'AbortError'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

async function runAuthWithRetry(execute, { signal, onRetry } = {}) {
  let lastError = null;

  for (let attempt = 0; attempt <= AUTH_MAX_RETRIES; attempt += 1) {
    if (signal?.aborted) {
      throw new DOMException('Запрос отменён', 'AbortError');
    }

    try {
      const result = await withTimeoutAndAbort(execute(), AUTH_TIMEOUT_MS, signal);
      if (result?.error) {
        if (isNetworkAuthError(result.error) && attempt < AUTH_MAX_RETRIES) {
          lastError = result.error;
          onRetry?.(attempt + 2, AUTH_MAX_RETRIES + 1);
          await sleep(AUTH_RETRY_DELAYS_MS[attempt] || 1000, signal);
          continue;
        }
        const authErr = new Error(translateAuthError(result.error));
        authErr.isNetworkError = isNetworkAuthError(result.error);
        throw authErr;
      }
      return result?.data;
    } catch (err) {
      if (err?.name === 'AbortError') throw err;

      const retryable = isNetworkAuthError(err);
      if (retryable && attempt < AUTH_MAX_RETRIES) {
        lastError = err;
        onRetry?.(attempt + 2, AUTH_MAX_RETRIES + 1);
        await sleep(AUTH_RETRY_DELAYS_MS[attempt] || 1000, signal);
        continue;
      }

      const wrapped = new Error(translateAuthError(err), { cause: err });
      wrapped.isNetworkError = retryable || Boolean(err?.isNetworkError);
      throw wrapped;
    }
  }

  const fallback = new Error(translateAuthError(lastError));
  fallback.isNetworkError = true;
  throw fallback;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [syncState, setSyncState] = useState({
    status: 'local', // 'local' | 'syncing' | 'synced' | 'error'
    error: '',
    lastSyncedAt: null,
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    let cancelled = false;

    async function initSession() {
      try {
        const { data } = await supabase.auth.getSession();
        if (cancelled) return;
        const nextSession = data?.session || null;
        setSession(nextSession);
        setUser(nextSession?.user || null);
      } catch {
        if (!cancelled) {
          setSession(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    }

    initSession();

    const { data: subscriptionData } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession || null);
        setUser(nextSession?.user || null);
        setAuthLoading(false);
        window.dispatchEvent(
          new CustomEvent('nexus:auth-changed', {
            detail: { userId: nextSession?.user?.id || null },
          }),
        );
      },
    );

    return () => {
      cancelled = true;
      subscriptionData?.subscription?.unsubscribe();
    };
  }, []);

  const signInWithPassword = useCallback(async (email, password, options = {}) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase не настроен в переменных окружения.');
    }

    const cleanEmail = String(email || '').trim();
    const rawPassword = String(password || '');

    const data = await runAuthWithRetry(
      () =>
        supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: rawPassword,
        }),
      options,
    );

    // Сразу обновляем auth-состояние, не дожидаясь фоновой синхронизации таблиц
    if (data?.session) {
      setSession(data.session);
      setUser(data.session.user || data.user || null);
    }
    return data;
  }, []);

  const signUpWithPassword = useCallback(async (email, password, options = {}) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase не настроен в переменных окружения.');
    }

    const cleanEmail = String(email || '').trim();
    const rawPassword = String(password || '');

    const data = await runAuthWithRetry(
      () =>
        supabase.auth.signUp({
          email: cleanEmail,
          password: rawPassword,
        }),
      options,
    );

    // Сразу обновляем auth-состояние, миграция localStorage -> Supabase пойдёт в фоне
    if (data?.session) {
      setSession(data.session);
      setUser(data.session.user || data.user || null);
    }
    return data;
  }, []);

  const signOut = useCallback(async () => {
    const prevUserId = user?.id || null;
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    // Очищаем пользовательский кэш, чтобы данные не утекли в другой аккаунт
    clearUserScopedCache(prevUserId);
    setCloudReadyUser(null);
    setSession(null);
    setUser(null);
    setSyncState({ status: 'local', error: '', lastSyncedAt: null });
    window.dispatchEvent(
      new CustomEvent('nexus:auth-changed', { detail: { userId: null } }),
    );
  }, [user]);

  const manualSync = useCallback(() => {
    window.dispatchEvent(new CustomEvent('nexus:manual-sync'));
  }, []);

  const updateSyncMeta = useCallback((patch) => {
    setSyncState((prev) => ({ ...prev, ...patch }));
  }, []);

  const openAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const value = useMemo(
    () => ({
      session,
      user,
      userId: user?.id || null,
      authLoading,
      authConfigured: isSupabaseConfigured,
      authModalOpen,
      syncState,
      openAuthModal,
      closeAuthModal,
      signInWithPassword,
      signUpWithPassword,
      signOut,
      manualSync,
      updateSyncMeta,
    }),
    [
      session,
      user,
      authLoading,
      authModalOpen,
      syncState,
      openAuthModal,
      closeAuthModal,
      signInWithPassword,
      signUpWithPassword,
      signOut,
      manualSync,
      updateSyncMeta,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth должен использоваться внутри <AuthProvider>.');
  }
  return ctx;
}
