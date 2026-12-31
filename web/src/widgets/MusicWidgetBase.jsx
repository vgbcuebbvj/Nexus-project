import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Database,
  HardDrive,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import MusicEmbedGuideModal from '../components/MusicEmbedGuideModal';
import { useAudioHub } from '../context/AudioHubContext';
import {
  autoFitEmbedSize,
  createPlaylistId,
  deleteSupabasePlaylist,
  fetchSupabasePlaylists,
  insertSupabasePlaylist,
  loadLocalPlaylists,
  saveLocalPlaylists,
} from '../utils/musicEmbeds';

function loadMusicGuideSeen(provider) {
  try {
    return localStorage.getItem(`nexus_music_guide_seen_${provider}_v1`) === '1';
  } catch {
    return false;
  }
}

function saveMusicGuideSeen(provider) {
  try {
    localStorage.setItem(`nexus_music_guide_seen_${provider}_v1`, '1');
  } catch {
    // Ignore storage quota errors
  }
}

export default function MusicWidgetBase({
  provider,
  title,
  subtitle,
  icon: ServiceIcon,
  accentClass,
  accentBadgeClass,
  placeholder,
  guideSteps,
  allowAttr,
  validateAndNormalize,
  dark = true,
}) {
  const [playlists, setPlaylists] = useState(() => loadLocalPlaylists(provider));
  const [activeId, setActiveId] = useState(() => {
    const initial = loadLocalPlaylists(provider);
    return initial[0]?.id || null;
  });
  const [syncMode, setSyncMode] = useState('local'); // 'local' | 'supabase'
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideSeen, setGuideSeen] = useState(() => loadMusicGuideSeen(provider));

  const [embedInput, setEmbedInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [error, setError] = useState('');

  const containerRef = useRef(null);
  const iframeRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(480);

  const { activeSource, activateSource, releaseExternal } = useAudioHub();
  const isThisActive = activeSource === provider;
  const isPausedByAmbient = activeSource === 'ambient';
  const isPausedByOtherPlayer =
    activeSource !== null && activeSource !== provider && activeSource !== 'ambient';
  const isMuted = isPausedByAmbient || isPausedByOtherPlayer;
  const otherLabel = activeSource === 'yandex' ? 'Яндекс Музыка' : 'Spotify';

  // Если пользователь кликнул прямо внутрь cross-origin iframe, окно теряет фокус
  // и document.activeElement указывает на этот iframe — активируем источник автоматически.
  useEffect(() => {
    const onWindowBlur = () => {
      if (iframeRef.current && document.activeElement === iframeRef.current) {
        activateSource(provider);
      }
    };
    window.addEventListener('blur', onWindowBlur);
    return () => window.removeEventListener('blur', onWindowBlur);
  }, [activateSource, provider]);

  // Отслеживаем реальную ширину карточки через ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width;
      if (typeof width === 'number' && width > 0) {
        setContainerWidth(Math.round(width));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Для авторизованных пользователей синхронизируем с public.workspace_playlists
  useEffect(() => {
    let cancelled = false;

    async function loadFromSupabase() {
      const res = await fetchSupabasePlaylists(provider);
      if (cancelled) return;
      if (res.mode === 'supabase' && Array.isArray(res.items)) {
        setSyncMode('supabase');
        setPlaylists(res.items);
        saveLocalPlaylists(provider, res.items);
        setActiveId((prev) =>
          res.items.some((p) => p.id === prev) ? prev : res.items[0]?.id || null,
        );
      } else {
        setSyncMode('local');
      }
    }

    loadFromSupabase();
    return () => {
      cancelled = true;
    };
  }, [provider]);

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activeId) || playlists[0] || null,
    [playlists, activeId],
  );

  const compactMode = containerWidth < 380;

  const fitSize = useMemo(() => {
    if (!activePlaylist) return { height: 220, maxHeight: 380, needsScroll: false };
    return autoFitEmbedSize({
      embedUrl: activePlaylist.embedUrl,
      parsedHeight: activePlaylist.parsedHeight,
      type: activePlaylist.type,
      containerWidth,
      compactMode,
    });
  }, [activePlaylist, containerWidth, compactMode]);

  const openGuide = () => {
    setGuideOpen(true);
    if (!guideSeen) {
      setGuideSeen(true);
      saveMusicGuideSeen(provider);
    }
  };

  const addPlaylistFromRaw = async (rawCode, optionalTitle = '') => {
    const parsed = validateAndNormalize(rawCode);

    const tempId = createPlaylistId('local');
    const newItem = {
      id: tempId,
      title: optionalTitle.trim() || parsed.defaultTitle,
      embedUrl: parsed.embedUrl,
      type: parsed.type,
      parsedHeight: parsed.parsedHeight,
      createdAt: new Date().toISOString(),
    };

    const nextList = [newItem, ...playlists];
    setPlaylists(nextList);
    setActiveId(tempId);
    saveLocalPlaylists(provider, nextList);

    const synced = await insertSupabasePlaylist(provider, newItem);
    if (synced.synced && synced.row) {
      setSyncMode('supabase');
      setPlaylists((prev) => {
        const updated = prev.map((item) => (item.id === tempId ? synced.row : item));
        saveLocalPlaylists(provider, updated);
        return updated;
      });
      setActiveId((prev) => (prev === tempId ? synced.row.id : prev));
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await addPlaylistFromRaw(embedInput, nameInput);
      setEmbedInput('');
      setNameInput('');
    } catch (err) {
      setError(err?.message || 'Неверный формат кода или ссылки.');
    }
  };

  const handleDelete = async (id) => {
    const nextList = playlists.filter((item) => item.id !== id);
    setPlaylists(nextList);
    saveLocalPlaylists(provider, nextList);
    if (activeId === id) {
      setActiveId(nextList[0]?.id || null);
    }
    await deleteSupabasePlaylist(provider, id);
  };

  const handleRandom = () => {
    if (playlists.length === 0) return;
    if (playlists.length === 1) {
      setActiveId(playlists[0].id);
      return;
    }
    const candidates = playlists.filter((item) => item.id !== activePlaylist?.id);
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (pick) setActiveId(pick.id);
  };

  return (
    <div ref={containerRef} className="flex flex-col h-full gap-3">
      {/* Шапка виджета */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${accentBadgeClass}`}
          >
            <ServiceIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2
              className={`text-lg font-semibold leading-tight ${
                dark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {title}
            </h2>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
              <span className="truncate">{subtitle}</span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px]">
                {syncMode === 'supabase' ? (
                  <>
                    <Database className="w-2.5 h-2.5 text-emerald-400" />
                    <span className="text-emerald-300">Supabase</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-2.5 h-2.5 text-amber-300" />
                    <span>localStorage</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activePlaylist && (
            <button
              type="button"
              onClick={() =>
                isThisActive ? releaseExternal(provider) : activateSource(provider)
              }
              title={
                isThisActive
                  ? 'Остановить плеер (при включённом автозатухании плавно вернётся фон)'
                  : 'Включить плеер (приглушит фон и второй плеер)'
              }
              className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold transition ${
                isThisActive
                  ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : isMuted
                    ? 'border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-white/10 bg-white/[0.05] text-slate-300 hover:border-sky-300/35 hover:bg-sky-500/15 hover:text-white'
              }`}
            >
              {isThisActive ? (
                <>
                  <Volume2 className="w-3 h-3" />
                  <span>Остановить</span>
                </>
              ) : isMuted ? (
                <>
                  <VolumeX className="w-3 h-3" />
                  <span>На паузе</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  <span>Слушать</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleRandom}
            disabled={playlists.length < 2}
            title="Случайный плейлист"
            aria-label="Случайный плейлист"
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>

          {/* Кнопка инструкции: квадратная, светится оранжевым до первого открытия, затем синяя */}
          <button
            type="button"
            onClick={openGuide}
            title="Как добавить плейлист (пошаговая инструкция)"
            aria-label="Открыть инструкцию"
            className={`rounded-lg border p-1.5 transition-all duration-700 ${
              guideSeen
                ? 'border-sky-400/35 bg-sky-500/15 text-sky-200 shadow-none hover:border-sky-400/55 hover:bg-sky-500/25 hover:text-white'
                : 'nexus-amber-glow border-amber-400/60 bg-gradient-to-br from-amber-500/25 to-orange-500/20 text-amber-200 hover:from-amber-500/35 hover:to-orange-500/30 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Форма добавления iframe / ссылки */}
      <form onSubmit={handleAdd} className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={embedInput}
            onChange={(e) => {
              setEmbedInput(e.target.value);
              if (error) setError('');
            }}
            placeholder={placeholder}
            className="flex-1 min-w-0 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
          />
          <input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Название (необязательно)"
            className="sm:w-44 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={!embedInput.trim()}
            className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition disabled:opacity-45 active:scale-95 ${accentClass}`}
          >
            <Plus className="w-3.5 h-3.5" />
            Добавить
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Список сохранённых плейлистов */}
      {playlists.length > 0 && (
        <div className="nexus-scroll flex gap-1.5 overflow-x-auto pb-1">
          {playlists.map((item) => {
            const active = item.id === activePlaylist?.id;
            return (
              <div
                key={item.id}
                className={`group inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs transition ${
                  active
                    ? 'border-sky-300/45 bg-white/15 text-white'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.09] hover:text-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className="max-w-[160px] truncate text-left font-medium"
                  title={item.title}
                >
                  {item.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label={`Удалить ${item.title}`}
                  className="text-slate-500 transition hover:text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Безопасный встроенный плеер, стеклянная заглушка паузы или пустое состояние */}
      {activePlaylist ? (
        isMuted ? (
          <div className="flex flex-1 min-h-[124px] sm:min-h-[156px] flex-col items-center justify-center rounded-2xl border border-amber-400/25 bg-black/25 px-4 py-4 sm:py-6 text-center backdrop-blur-md">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/15 text-amber-200">
              <VolumeX className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-white">
              {isPausedByAmbient
                ? 'На паузе — включена фоновая музыка'
                : `На паузе — активен источник «${otherLabel}»`}
            </p>
            <p className="mt-1 max-w-xs text-[11px] text-slate-300/85">
              Одновременно работает только один источник звука.
            </p>
            <button
              type="button"
              onClick={() => activateSource(provider)}
              className={`mt-3 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${accentClass}`}
            >
              <Play className="w-3.5 h-3.5" />
              Включить обратно
            </button>
          </div>
        ) : (
          <div
            onPointerDownCapture={() => {
              if (!isThisActive) activateSource(provider);
            }}
            className={`nexus-scroll overflow-y-auto rounded-2xl border bg-black/35 transition ${
              isThisActive ? 'border-emerald-400/40 ring-1 ring-emerald-400/20' : 'border-white/10'
            }`}
            style={{
              maxHeight: `${fitSize.maxHeight}px`,
            }}
          >
            <iframe
              ref={iframeRef}
              key={activePlaylist.id}
              src={activePlaylist.embedUrl}
              title={activePlaylist.title}
              width="100%"
              height={fitSize.height}
              allow={allowAttr}
              sandbox="allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation"
              className="block w-full border-0"
            />
          </div>
        )
      ) : (
        <div className="flex flex-1 min-h-[120px] sm:min-h-[152px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/12 bg-black/15 px-4 py-4 sm:py-6 text-center">
          <ServiceIcon className="w-7 h-7 text-slate-400/75 mb-2" />
          <p className="text-xs font-medium text-slate-200">
            Плейлистов пока нет
          </p>
          <p className="mt-1 max-w-xs text-[11px] text-slate-400">
            Вставьте безопасный HTML-код &lt;iframe&gt; выше, чтобы слушать музыку прямо в NEXUS.
          </p>
          <button
            type="button"
            onClick={openGuide}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-white/[0.12] hover:text-white"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Открыть инструкцию
          </button>
        </div>
      )}

      {/* Центрированная инструкция с 4 визуальными шагами */}
      <MusicEmbedGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        provider={provider}
        guideSteps={guideSteps}
        onQuickAdd={(code) => addPlaylistFromRaw(code)}
      />
    </div>
  );
}
