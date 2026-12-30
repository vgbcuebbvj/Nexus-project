import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_BUILTIN_TRACKS,
  deleteTrackBlob,
  getTrackBlob,
  isSupportedAudioFile,
  loadLocalAmbientState,
  loadUserTracksMeta,
  parseFileMeta,
  putTrackBlob,
  readAudioDuration,
  saveLocalAmbientState,
  saveUserTracksMeta,
} from '../config/ambientTracks';
import {
  STORAGE_KEYS,
  isCloudReadyForUser,
  readScopedJson,
  writeScopedJson,
} from '../lib/scopedStorage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AudioHubContext = createContext(null);

export function AudioHubProvider({ children }) {
  const initialPrefs = useMemo(() => loadLocalAmbientState(), []);
  const initialTracks = useMemo(() => loadUserTracksMeta(), []);

  // activeSource: 'ambient' | 'yandex' | 'spotify' | null
  const [activeSource, setActiveSource] = useState(null);
  const [tracks, setTracks] = useState(initialTracks);
  const [ambientTrackId, setAmbientTrackIdState] = useState(() => {
    if (
      initialPrefs.ambientTrackId &&
      initialTracks.some((t) => t.id === initialPrefs.ambientTrackId)
    ) {
      return initialPrefs.ambientTrackId;
    }
    return initialTracks[0]?.id || null;
  });
  const [playingTrackId, setPlayingTrackId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState(initialPrefs.volume);
  const [autoFade, setAutoFadeState] = useState(initialPrefs.autoFade);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [storageReady, setStorageReady] = useState(false);

  const audioRef = useRef(null);
  const urlCacheRef = useRef(new Map());
  const fadeRafRef = useRef(null);
  const currentVolRef = useRef(0);
  const targetVolRef = useRef(initialPrefs.volume);
  const autoFadeRef = useRef(initialPrefs.autoFade);
  const isPlayingRef = useRef(false);
  const activeSourceRef = useRef(null);
  const pendingTrackIdRef = useRef(null);
  const ambientTrackIdRef = useRef(ambientTrackId);
  const userIdRef = useRef(null);
  const tracksRef = useRef(tracks);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    targetVolRef.current = volume;
  }, [volume]);

  useEffect(() => {
    autoFadeRef.current = autoFade;
  }, [autoFade]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    activeSourceRef.current = activeSource;
  }, [activeSource]);

  useEffect(() => {
    ambientTrackIdRef.current = ambientTrackId;
  }, [ambientTrackId]);

  const ambientTrack = useMemo(
    () => tracks.find((t) => t.id === ambientTrackId) || tracks[0] || null,
    [tracks, ambientTrackId],
  );

  const currentTrack = useMemo(() => {
    if (playingTrackId) {
      const found = tracks.find((t) => t.id === playingTrackId);
      if (found) return found;
    }
    return ambientTrack;
  }, [tracks, playingTrackId, ambientTrack]);

  // При старте проверяем, что сохранённые треки действительно присутствуют в IndexedDB
  useEffect(() => {
    let cancelled = false;

    async function verifyStoredBlobs() {
      const available = [];
      for (const meta of initialTracks) {
        if (meta.audioUrl || meta.storageType === 'url') {
          available.push(meta);
          continue;
        }
        try {
          const blob = await getTrackBlob(meta.id);
          if (cancelled) return;
          if (blob) {
            available.push(meta);
          }
        } catch {
          // Если IndexedDB недоступен, оставляем метаданные нетронутыми
          available.push(meta);
        }
      }
      if (cancelled) return;
      if (available.length !== initialTracks.length) {
        setTracks(available);
        saveUserTracksMeta(available);
        setAmbientTrackIdState((prev) =>
          available.some((t) => t.id === prev) ? prev : available[0]?.id || null,
        );
      }
      setStorageReady(true);
    }

    verifyStoredBlobs();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Загружаем громкость / автозатухание из Supabase (для авторизованных пользователей)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let cancelled = false;

    async function loadRemotePrefs() {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id || null;
        if (cancelled) return;
        userIdRef.current = userId;
        if (!userId) return;

        const { data } = await supabase
          .from('workspace_settings')
          .select('ui_config')
          .eq('user_id', userId)
          .maybeSingle();

        if (cancelled) return;
        const remote = data?.ui_config?.ambient_state;
        if (!remote || typeof remote !== 'object') return;

        if (Number.isFinite(Number(remote.volume))) {
          const v = Math.max(0, Math.min(1, Number(remote.volume)));
          setVolumeState(v);
          targetVolRef.current = v;
        }
        if (typeof remote.autoFade === 'boolean') {
          setAutoFadeState(remote.autoFade);
          autoFadeRef.current = remote.autoFade;
        }
      } catch {
        // Fallback silently to localStorage
      }
    }

    loadRemotePrefs();

    const onCloudSynced = (e) => {
      const uid = e?.detail?.userId || null;
      userIdRef.current = uid;
      const remote = e?.detail?.ambientState;
      if (!remote || typeof remote !== 'object') return;
      if (Number.isFinite(Number(remote.volume))) {
        const v = Math.max(0, Math.min(1, Number(remote.volume)));
        setVolumeState(v);
        targetVolRef.current = v;
        if (isPlayingRef.current && !fadeRafRef.current && audioRef.current) {
          audioRef.current.volume = v;
        }
      }
      if (typeof remote.autoFade === 'boolean') {
        setAutoFadeState(remote.autoFade);
        autoFadeRef.current = remote.autoFade;
      }
    };

    const onAuthChanged = (e) => {
      const uid = e?.detail?.userId || null;
      userIdRef.current = uid;
      if (!uid) {
        const guest = readScopedJson(STORAGE_KEYS.ambientState, null);
        const v = Number.isFinite(Number(guest?.volume))
          ? Math.max(0, Math.min(1, Number(guest.volume)))
          : 0.45;
        const af = typeof guest?.autoFade === 'boolean' ? guest.autoFade : true;
        setVolumeState(v);
        targetVolRef.current = v;
        setAutoFadeState(af);
        autoFadeRef.current = af;
      }
    };

    window.addEventListener('nexus:cloud-synced', onCloudSynced);
    window.addEventListener('nexus:auth-changed', onAuthChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('nexus:cloud-synced', onCloudSynced);
      window.removeEventListener('nexus:auth-changed', onAuthChanged);
    };
  }, []);

  const persistPrefs = useCallback(async (patch = {}) => {
    const payload = {
      ambientTrackId:
        patch.ambientTrackId !== undefined
          ? patch.ambientTrackId
          : ambientTrackIdRef.current,
      volume: patch.volume !== undefined ? patch.volume : targetVolRef.current,
      autoFade: patch.autoFade !== undefined ? patch.autoFade : autoFadeRef.current,
    };

    const activeUserId = userIdRef.current;
    if (activeUserId) {
      writeScopedJson(STORAGE_KEYS.ambientState, payload, activeUserId);
    } else {
      saveLocalAmbientState(payload);
    }

    window.dispatchEvent(
      new CustomEvent('nexus:ambient-state-saved', {
        detail: {
          volume: payload.volume,
          autoFade: payload.autoFade,
          ambientTrackId: payload.ambientTrackId,
        },
      }),
    );

    // Не перезаписываем облачную строку до завершения первичной загрузки облака
    if (
      !isSupabaseConfigured ||
      !supabase ||
      !activeUserId ||
      !isCloudReadyForUser(activeUserId)
    ) {
      return;
    }

    try {
      const { data: existing } = await supabase
        .from('workspace_settings')
        .select('ui_config')
        .eq('user_id', activeUserId)
        .maybeSingle();

      if (!existing) return;

      const mergedUiConfig = {
        ...(existing.ui_config && typeof existing.ui_config === 'object'
          ? existing.ui_config
          : {}),
        ambient_state: {
          volume: payload.volume,
          autoFade: payload.autoFade,
        },
      };

      await supabase
        .from('workspace_settings')
        .update({
          ui_config: mergedUiConfig,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', activeUserId);
    } catch {
      // Non-critical remote prefs sync error
    }
  }, []);

  const ensureTrackObjectUrl = useCallback(async (trackId) => {
    const meta = tracksRef.current.find((t) => t.id === trackId);
    if (meta?.audioUrl) return meta.audioUrl;

    const cached = urlCacheRef.current.get(trackId);
    if (cached) return cached;

    const blob = await getTrackBlob(trackId);
    if (!blob) {
      throw new Error('Аудиофайл не найден в локальном хранилище (IndexedDB).');
    }
    const objUrl = URL.createObjectURL(blob);
    urlCacheRef.current.set(trackId, objUrl);
    return objUrl;
  }, []);

  const applyRawVolume = useCallback((val) => {
    const clamped = Math.max(0, Math.min(1, val));
    currentVolRef.current = clamped;
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const cancelFade = useCallback(() => {
    if (fadeRafRef.current) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
  }, []);

  const fadeTo = useCallback(
    (target, durationMs = 950) => {
      cancelFade();
      const clampedTarget = Math.max(0, Math.min(1, target));
      const startVol = currentVolRef.current;

      // Если вкладка скрыта, завершаем изменение громкости без лишнего rAF
      if (
        (typeof document !== 'undefined' && document.hidden) ||
        durationMs <= 0 ||
        Math.abs(clampedTarget - startVol) < 0.005
      ) {
        applyRawVolume(clampedTarget);
        return Promise.resolve();
      }

      const isMobileLike =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(max-width: 768px), (pointer: coarse)').matches;
      const minStepMs = isMobileLike ? 33 : 0;

      return new Promise((resolve) => {
        const startTime = performance.now();
        let lastUpdate = 0;

        const tick = (now) => {
          if (typeof document !== 'undefined' && document.hidden) {
            applyRawVolume(clampedTarget);
            fadeRafRef.current = null;
            resolve();
            return;
          }

          const progress = Math.min(1, (now - startTime) / durationMs);
          if (progress >= 1 || now - lastUpdate >= minStepMs) {
            lastUpdate = now;
            const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
            const nextVol = startVol + (clampedTarget - startVol) * eased;
            applyRawVolume(nextVol);
          }

          if (progress < 1) {
            fadeRafRef.current = requestAnimationFrame(tick);
          } else {
            fadeRafRef.current = null;
            resolve();
          }
        };
        fadeRafRef.current = requestAnimationFrame(tick);
      });
    },
    [applyRawVolume, cancelFade],
  );

  const playTrackById = useCallback(
    async (trackId, { fadeInMs = 900 } = {}) => {
      if (!trackId) return false;
      setAudioError('');
      cancelFade();

      // Сразу переводим activeSource в 'ambient', чтобы Яндекс Музыка и Spotify
      // мгновенно размонтировали свои iframe и перестали играть.
      activeSourceRef.current = 'ambient';
      setActiveSource('ambient');
      setPlayingTrackId(trackId);

      try {
        const url = await ensureTrackObjectUrl(trackId);
        const audio = audioRef.current;
        if (!audio) return false;

        if (audio.src !== url) {
          audio.src = url;
          audio.load();
        }
        audio.loop = true;
        audio.volume = 0;
        currentVolRef.current = 0;

        await audio.play();
        setIsPlaying(true);
        setAutoplayBlocked(false);
        pendingTrackIdRef.current = null;
        fadeTo(targetVolRef.current, fadeInMs);
        return true;
      } catch (err) {
        if (err?.name === 'NotAllowedError') {
          setAutoplayBlocked(true);
          pendingTrackIdRef.current = trackId;
          setIsPlaying(false);
          return false;
        }
        setAudioError(err?.message || 'Не удалось воспроизвести аудиофайл.');
        setIsPlaying(false);
        return false;
      }
    },
    [cancelFade, ensureTrackObjectUrl, fadeTo],
  );

  // Если автозапуск заблокирован браузером — стартуем по первому клику / клавише
  useEffect(() => {
    if (!autoplayBlocked) return undefined;

    const resumeOnGesture = () => {
      const pendingId = pendingTrackIdRef.current || ambientTrackIdRef.current;
      setAutoplayBlocked(false);
      pendingTrackIdRef.current = null;
      if (
        pendingId &&
        activeSourceRef.current !== 'yandex' &&
        activeSourceRef.current !== 'spotify'
      ) {
        playTrackById(pendingId, { fadeInMs: 900 });
      }
    };

    window.addEventListener('pointerdown', resumeOnGesture, { once: true });
    window.addEventListener('keydown', resumeOnGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', resumeOnGesture);
      window.removeEventListener('keydown', resumeOnGesture);
    };
  }, [autoplayBlocked, playTrackById]);

  // Очистка ObjectURL при размонтировании провайдера
  useEffect(() => {
    const audioEl = audioRef.current;
    const urlMap = urlCacheRef.current;
    return () => {
      cancelFade();
      audioEl?.pause();
      urlMap.forEach((url) => URL.revokeObjectURL(url));
      urlMap.clear();
    };
  }, [cancelFade]);

  const pauseAmbient = useCallback(
    async ({ fade = true, durationMs = 850, clearSource = true } = {}) => {
      if (!isPlayingRef.current) {
        if (clearSource && activeSourceRef.current === 'ambient') {
          setActiveSource(null);
        }
        return;
      }

      if (fade) {
        await fadeTo(0, durationMs);
      }
      audioRef.current?.pause();
      setIsPlaying(false);
      if (clearSource && activeSourceRef.current === 'ambient') {
        setActiveSource(null);
      }
    },
    [fadeTo],
  );

  const playAmbient = useCallback(
    async (trackIdOverride = null) => {
      const targetId =
        trackIdOverride || playingTrackId || ambientTrack?.id || tracks[0]?.id || null;
      if (!targetId) return false;
      return playTrackById(targetId, { fadeInMs: 900 });
    },
    [playingTrackId, ambientTrack, tracks, playTrackById],
  );

  const setAmbientTrack = useCallback(
    async (trackId, { play = true } = {}) => {
      if (!trackId) return;
      setAmbientTrackIdState(trackId);
      ambientTrackIdRef.current = trackId;
      persistPrefs({ ambientTrackId: trackId });
      if (play) {
        // Немедленно переключаем activeSource -> 'ambient' и плавно запускаем трек
        activeSourceRef.current = 'ambient';
        setActiveSource('ambient');
        await playTrackById(trackId, { fadeInMs: 900 });
      }
    },
    [persistPrefs, playTrackById],
  );

  const addAudioFiles = useCallback(
    async (fileList) => {
      const validFiles = Array.from(fileList || []).filter(isSupportedAudioFile);
      if (validFiles.length === 0) {
        throw new Error('Поддерживаются файлы .mp3, .wav, .ogg, .m4a и .flac.');
      }

      setAudioError('');
      const added = [];

      for (const file of validFiles) {
        const id = `track-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await putTrackBlob(id, file);
        const objUrl = URL.createObjectURL(file);
        urlCacheRef.current.set(id, objUrl);

        const duration = await readAudioDuration(objUrl);
        const parsed = parseFileMeta(file.name);

        added.push({
          id,
          title: parsed.title,
          artist: parsed.artist,
          duration,
          size: file.size,
          mimeType: file.type || 'audio/mpeg',
          storageType: 'indexeddb',
          createdAt: new Date().toISOString(),
        });
      }

      setTracks((prev) => {
        const next = [...added, ...prev];
        saveUserTracksMeta(next);
        return next;
      });

      if (!ambientTrackIdRef.current && added[0]) {
        setAmbientTrackIdState(added[0].id);
        ambientTrackIdRef.current = added[0].id;
        persistPrefs({ ambientTrackId: added[0].id });
      }

      return added;
    },
    [persistPrefs],
  );

  const updateTrackMeta = useCallback((trackId, { title, artist }) => {
    const cleanTitle = String(title || '').trim();
    const cleanArtist = String(artist || '').trim();
    if (!cleanTitle) return;

    setTracks((prev) => {
      const next = prev.map((t) =>
        t.id === trackId
          ? {
              ...t,
              title: cleanTitle,
              artist: cleanArtist || 'Мой файл',
            }
          : t,
      );
      saveUserTracksMeta(next);
      return next;
    });
  }, []);

  const deleteTrack = useCallback(
    async (trackId) => {
      if (playingTrackId === trackId) {
        cancelFade();
        audioRef.current?.pause();
        if (audioRef.current) audioRef.current.src = '';
        setIsPlaying(false);
        setPlayingTrackId(null);
        if (activeSourceRef.current === 'ambient') {
          setActiveSource(null);
        }
      }

      const cachedUrl = urlCacheRef.current.get(trackId);
      if (cachedUrl) {
        URL.revokeObjectURL(cachedUrl);
        urlCacheRef.current.delete(trackId);
      }

      const targetMeta = tracksRef.current.find((t) => t.id === trackId);
      if (!targetMeta?.audioUrl && targetMeta?.storageType !== 'url') {
        try {
          await deleteTrackBlob(trackId);
        } catch {
          // Ignore IndexedDB deletion error
        }
      }

      let fallbackId = null;
      setTracks((prev) => {
        const next = prev.filter((t) => t.id !== trackId);
        fallbackId = next[0]?.id || null;
        saveUserTracksMeta(next);
        return next;
      });

      if (ambientTrackIdRef.current === trackId) {
        setAmbientTrackIdState(fallbackId);
        ambientTrackIdRef.current = fallbackId;
        persistPrefs({ ambientTrackId: fallbackId });
      }
    },
    [cancelFade, persistPrefs, playingTrackId],
  );

  const restoreDefaultTracks = useCallback(() => {
    const defaults = DEFAULT_BUILTIN_TRACKS.map((item) => ({ ...item }));
    setTracks((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const missing = defaults.filter((t) => !existingIds.has(t.id));
      const next = [...prev, ...missing];
      saveUserTracksMeta(next);
      return next;
    });
    if (!ambientTrackIdRef.current && defaults[0]) {
      setAmbientTrackIdState(defaults[0].id);
      ambientTrackIdRef.current = defaults[0].id;
      persistPrefs({ ambientTrackId: defaults[0].id });
    }
  }, [persistPrefs]);

  const setVolume = useCallback(
    (nextVol) => {
      const clamped = Math.max(0, Math.min(1, Number(nextVol)));
      setVolumeState(clamped);
      targetVolRef.current = clamped;
      if (isPlayingRef.current && !fadeRafRef.current) {
        applyRawVolume(clamped);
      }
      persistPrefs({ volume: clamped });
    },
    [applyRawVolume, persistPrefs],
  );

  const setAutoFade = useCallback(
    (nextVal) => {
      const enabled = Boolean(nextVal);
      setAutoFadeState(enabled);
      autoFadeRef.current = enabled;
      persistPrefs({ autoFade: enabled });
    },
    [persistPrefs],
  );

  const activateSource = useCallback(
    async (source) => {
      if (source === null) {
        setActiveSource(null);
        await pauseAmbient({ fade: true, durationMs: 850, clearSource: false });
        return;
      }

      if (source === 'ambient') {
        await playAmbient();
        return;
      }

      // 'yandex' или 'spotify'
      activeSourceRef.current = source;
      setActiveSource(source);
      pendingTrackIdRef.current = null;
      setAutoplayBlocked(false);

      if (autoFadeRef.current && isPlayingRef.current) {
        await fadeTo(0, 1000);
        if (activeSourceRef.current !== 'ambient') {
          audioRef.current?.pause();
          setIsPlaying(false);
        }
      }
    },
    [fadeTo, pauseAmbient, playAmbient],
  );

  const releaseExternal = useCallback(
    async (provider) => {
      if (activeSourceRef.current !== provider) return;

      const fallbackTrackId = ambientTrackIdRef.current || tracksRef.current[0]?.id || null;
      if (autoFadeRef.current && fallbackTrackId) {
        await playTrackById(fallbackTrackId, { fadeInMs: 950 });
      } else {
        activeSourceRef.current = null;
        setActiveSource(null);
      }
    },
    [playTrackById],
  );

  const value = useMemo(
    () => ({
      activeSource,
      tracks,
      ambientTrackId,
      ambientTrack,
      currentTrack,
      playingTrackId,
      isPlaying,
      volume,
      autoFade,
      autoplayBlocked,
      audioError,
      storageReady,
      activateSource,
      releaseExternal,
      addAudioFiles,
      updateTrackMeta,
      deleteTrack,
      restoreDefaultTracks,
      playAmbient,
      playTrackById,
      pauseAmbient,
      setAmbientTrack,
      setVolume,
      setAutoFade,
      fadeTo,
    }),
    [
      activeSource,
      tracks,
      ambientTrackId,
      ambientTrack,
      currentTrack,
      playingTrackId,
      isPlaying,
      volume,
      autoFade,
      autoplayBlocked,
      audioError,
      storageReady,
      activateSource,
      releaseExternal,
      addAudioFiles,
      updateTrackMeta,
      deleteTrack,
      restoreDefaultTracks,
      playAmbient,
      playTrackById,
      pauseAmbient,
      setAmbientTrack,
      setVolume,
      setAutoFade,
      fadeTo,
    ],
  );

  return (
    <AudioHubContext.Provider value={value}>
      {/* Единый глобальный фоновый HTML5-аудиоэлемент */}
      <audio
        ref={audioRef}
        preload="none"
        className="hidden"
        onError={() => {
          setAudioError('Не удалось воспроизвести выбранный аудиофайл.');
          setIsPlaying(false);
        }}
      />
      {children}
    </AudioHubContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAudioHub() {
  const ctx = useContext(AudioHubContext);
  if (!ctx) {
    throw new Error('useAudioHub должен использоваться внутри <AudioHubProvider>.');
  }
  return ctx;
}
