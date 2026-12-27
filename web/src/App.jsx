import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import {
  AlertCircle,
  Bookmark,
  BookmarkPlus,
  Check,
  Database,
  HardDrive,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  StickyNote,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import AmbientMenuButton from './components/AmbientMenuButton';
import HexGlobeSelector from './components/HexGlobeSelector';
import NexusLogo from './components/NexusLogo';
import SettingsDrawer from './components/SettingsDrawer';
import SortableWidgetCard from './components/SortableWidgetCard';
import {
  BUILTIN_PRESETS,
  filterValidPresetApps,
  loadCustomPresets,
  loadWidgetLayouts,
  loadWidgetOrder,
  sanitizeLayoutsMap,
  saveCustomPresets,
  saveWidgetLayouts,
  saveWidgetOrder,
  serializeLayouts,
} from './config/presets';
import {
  LANDSCAPES,
  loadNexusSettings,
  saveNexusSettings,
} from './config/landscapes';
import { useWeather } from './hooks/useWeather';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { APP_CATALOG, WIDGET_REGISTRY, getDefaultWidgetLayout } from './widgets';

const WORKSPACE_KEY = 'default';
const STORAGE_APPS_KEY = 'dashboard_hub_selected_apps';
const STORAGE_NOTES_KEY = 'dashboard_hub_notes';

// Жёстко удерживает перетаскиваемую карточку в пределах видимого окна
function restrictToWindow({ transform, draggingNodeRect, windowRect }) {
  if (!draggingNodeRect || !windowRect) return transform;
  const pad = 12;
  const minX = windowRect.left + pad - draggingNodeRect.left;
  const maxX = windowRect.right - pad - draggingNodeRect.right;
  const minY = windowRect.top + pad - draggingNodeRect.top;
  const maxY = windowRect.bottom - pad - draggingNodeRect.bottom;
  return {
    ...transform,
    x: minX <= maxX ? Math.min(Math.max(transform.x, minX), maxX) : 0,
    y: minY <= maxY ? Math.min(Math.max(transform.y, minY), maxY) : 0,
  };
}

const DND_MODIFIERS = [restrictToWindow];
const DND_AUTO_SCROLL = { threshold: { x: 0, y: 0.15 } };

const DEFAULT_SELECTED_APPS = APP_CATALOG.filter((app) => app.defaultEnabled).map(
  (app) => app.id,
);
const VALID_APP_IDS = new Set(APP_CATALOG.map((app) => app.id));

const DEFAULT_NOTES = [
  {
    id: 'local-1',
    text: 'Настроить виджеты на вкладке «Выбор приложений»',
    done: false,
    created_at: new Date().toISOString(),
  },
  {
    id: 'local-2',
    text: 'Открыть «Рабочий хаб» для ежедневной работы',
    done: true,
    created_at: new Date().toISOString(),
  },
];

const GLASS_BASE_RGB = {
  day: '206, 219, 232',
  night: '7, 14, 24',
};

const GLASS_BORDER_ALPHA = {
  day: 0.42,
  night: 0.14,
};

function sanitizeSelectedApps(raw) {
  if (!Array.isArray(raw)) return DEFAULT_SELECTED_APPS;
  return raw.filter((id) => VALID_APP_IDS.has(id));
}

function loadCachedApps() {
  try {
    const raw = localStorage.getItem(STORAGE_APPS_KEY);
    if (!raw) return DEFAULT_SELECTED_APPS;
    return sanitizeSelectedApps(JSON.parse(raw));
  } catch {
    return DEFAULT_SELECTED_APPS;
  }
}

function saveCachedApps(apps) {
  try {
    localStorage.setItem(STORAGE_APPS_KEY, JSON.stringify(apps));
  } catch {
    // Ignore storage quota errors
  }
}

function loadCachedNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_NOTES_KEY);
    if (!raw) return DEFAULT_NOTES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_NOTES;
  } catch {
    return DEFAULT_NOTES;
  }
}

function saveCachedNotes(notes) {
  try {
    localStorage.setItem(STORAGE_NOTES_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors
  }
}

function formatClock(date) {
  return date.toLocaleTimeString('ru-RU');
}

function formatDateLabel(date) {
  return date.toLocaleDateString('ru-RU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

const LiveClock = memo(function LiveClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex items-baseline gap-2.5 border-l border-white/15 pl-3 sm:pl-4">
      <span className="font-mono text-xl sm:text-2xl font-bold tracking-wider text-white">
        {formatClock(now)}
      </span>
      <span className="hidden sm:inline text-xs font-medium capitalize text-slate-300/90">
        {formatDateLabel(now)}
      </span>
    </div>
  );
});

function LandscapeBackdrop({ landscapeId, timeMode, brightness, dimming }) {
  const activeLandscape =
    LANDSCAPES.find((item) => item.id === landscapeId) || LANDSCAPES[0];
  const activeVariant =
    activeLandscape.variants[timeMode] || activeLandscape.variants.night;
  const overlayBlur = (dimming / 75) * 4;

  // Держим в DOM только выбранный пейзаж (день + ночь) вместо всех 6 сразу
  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden bg-[#061019] pointer-events-none"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 transition-[filter] duration-500"
        style={{ filter: `brightness(${brightness}%)` }}
      >
        {['day', 'night'].map((mode) => {
          const active = mode === timeMode;
          const variant = activeLandscape.variants[mode];

          return (
            <div
              key={`${activeLandscape.id}-${mode}`}
              className={`absolute -inset-2 will-change-[opacity] transition-opacity duration-1000 ease-in-out ${
                active ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                backgroundColor: variant.base,
                backgroundImage: variant.image
                  ? `url("${variant.image}")`
                  : variant.fallback,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
          );
        })}
      </div>

      {/* Atmospheric overlay: мягкий туман, затемнение и лёгкое размытие */}
      <div
        className="absolute inset-0 transition-colors duration-500"
        style={{
          backgroundImage: activeVariant.mist,
          backgroundColor: `rgba(10, 20, 32, ${((timeMode === 'day' ? Math.max(dimming, 14) : dimming) / 100).toFixed(2)})`,
          backdropFilter: overlayBlur > 0.2 ? `blur(${overlayBlur.toFixed(1)}px)` : 'none',
          WebkitBackdropFilter: overlayBlur > 0.2 ? `blur(${overlayBlur.toFixed(1)}px)` : 'none',
        }}
      />

      {/* Мягкая виньетка по краям */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 48%, rgba(2, 6, 12, 0.34) 100%)',
        }}
      />
    </div>
  );
}

function NotesDrawer({
  open,
  hidden,
  onToggle,
  notes,
  onAddNote,
  onToggleNote,
  onDeleteNote,
  syncStatus,
  syncError,
  isSyncing,
  onRefresh,
}) {
  const [input, setInput] = useState('');
  const pendingCount = notes.filter((n) => !n.done).length;
  const doneCount = notes.length - pendingCount;
  const isConnected = syncStatus === 'supabase';

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    onAddNote(text);
    setInput('');
  };

  return (
    <>
      {open && (
        <div
          onClick={onToggle}
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Фиксированная вертикальная закладка справа */}
      <button
        type="button"
        onClick={onToggle}
        aria-label={open ? 'Закрыть заметки' : 'Открыть заметки'}
        aria-expanded={open}
        className={`fixed top-1/2 -translate-y-1/2 flex flex-col items-center gap-2 rounded-l-2xl border border-r-0 border-white/15 bg-slate-950/88 px-2.5 py-4 text-white shadow-2xl backdrop-blur-xl transition-all duration-300 hover:bg-slate-900 ${
          open ? 'right-[min(24rem,100vw)] z-50' : 'right-0'
        } ${hidden ? 'z-30 opacity-0 pointer-events-none' : 'z-50 opacity-100'}`}
      >
        <StickyNote className="w-4 h-4 text-amber-300" />
        <span
          className="text-xs font-semibold tracking-wider uppercase select-none"
          style={{ writingMode: 'vertical-rl' }}
        >
          Заметки
        </span>
        {pendingCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950">
            {pendingCount}
          </span>
        )}
      </button>

      {/* Выдвижная панель заметок */}
      <aside
        className={`fixed top-0 right-0 z-50 flex h-full w-full max-w-sm flex-col border-l border-white/15 bg-slate-950/90 text-slate-100 shadow-2xl backdrop-blur-2xl transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-amber-300" />
              <h2 className="text-lg font-semibold text-white">Заметки</h2>
            </div>

            <div
              title={syncError || undefined}
              className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                isConnected
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
              }`}
            >
              {isConnected ? (
                <>
                  <Database className="w-3 h-3" />
                  Supabase подключён
                </>
              ) : (
                <>
                  <HardDrive className="w-3 h-3" />
                  localStorage
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1">
            {isSupabaseConfigured && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isSyncing}
                title="Синхронизировать с Supabase"
                className="rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onToggle}
              aria-label="Закрыть панель заметок"
              className="rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 px-5 pt-4 pb-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Новая заметка или задача..."
            className="flex-1 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none transition focus:border-sky-400"
          />
          <button
            type="submit"
            aria-label="Добавить заметку"
            className="rounded-xl bg-sky-600 px-3 py-2 text-white transition hover:bg-sky-500 active:scale-95"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        {syncError && !isConnected && (
          <p className="mx-5 mb-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
            Используется локальный кэш: {syncError}
          </p>
        )}

        <div className="nexus-scroll flex-1 overflow-y-auto px-5 pb-4 space-y-2">
          {notes.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 py-10 text-center text-slate-500">
              <StickyNote className="w-6 h-6 mb-2 opacity-60" />
              <p className="text-sm font-medium">Заметок пока нет</p>
              <p className="text-xs mt-0.5">Добавьте первую задачу выше</p>
            </div>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/5 px-3 py-2.5 text-sm transition hover:bg-white/10"
              >
                <button
                  type="button"
                  onClick={() => onToggleNote(note.id)}
                  className="flex flex-1 min-w-0 items-center gap-2.5 text-left"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                      note.done
                        ? 'border-emerald-500 bg-emerald-500 text-black'
                        : 'border-slate-500'
                    }`}
                  >
                    {note.done && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span
                    className={`truncate ${
                      note.done ? 'line-through text-slate-500' : 'text-slate-100'
                    }`}
                  >
                    {note.text}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNote(note.id)}
                  aria-label="Удалить заметку"
                  className="shrink-0 text-slate-500 transition hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-xs text-slate-400">
          <span>Всего: {notes.length}</span>
          <span>Выполнено: {doneCount}</span>
        </div>
      </aside>
    </>
  );
}

export default function App() {
  const [settings, setSettings] = useState(loadNexusSettings);
  // open | exiting | closed (после входа на главную страницу сфера закрыта и не редактируется)
  const [globePhase, setGlobePhase] = useState('open');
  const globeTimerRef = useRef(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [themeSwitching, setThemeSwitching] = useState(false);
  const themeSwitchTimerRef = useRef(null);
  const [activeTab, setActiveTab] = useState('hub'); // catalog | hub
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [selectedApps, setSelectedApps] = useState(loadCachedApps);
  const [widgetOrder, setWidgetOrder] = useState(loadWidgetOrder);
  const [widgetLayouts, setWidgetLayouts] = useState(loadWidgetLayouts);
  const [customPresets, setCustomPresets] = useState(loadCustomPresets);
  const [activePresetId, setActivePresetId] = useState(null);
  const [presetNotice, setPresetNotice] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetNameDraft, setPresetNameDraft] = useState('');
  const [authUserId, setAuthUserId] = useState(null);
  const [notes, setNotes] = useState(loadCachedNotes);
  const [syncStatus, setSyncStatus] = useState('local'); // supabase | local
  const [syncError, setSyncError] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  const gridRef = useRef(null);
  const extraUiConfigRef = useRef({});

  useEffect(() => {
    const onMapStateSaved = (e) => {
      if (e?.detail && typeof e.detail === 'object') {
        extraUiConfigRef.current = {
          ...extraUiConfigRef.current,
          map_state: e.detail,
        };
      }
    };
    const onAmbientStateSaved = (e) => {
      if (e?.detail && typeof e.detail === 'object') {
        extraUiConfigRef.current = {
          ...extraUiConfigRef.current,
          ambient_state: e.detail,
        };
      }
    };
    window.addEventListener('nexus:map-state-saved', onMapStateSaved);
    window.addEventListener('nexus:ambient-state-saved', onAmbientStateSaved);
    return () => {
      window.removeEventListener('nexus:map-state-saved', onMapStateSaved);
      window.removeEventListener('nexus:ambient-state-saved', onAmbientStateSaved);
    };
  }, []);
  const [gridWidth, setGridWidth] = useState(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth - 64, 1520) : 1200,
  );
  const [gridColumns, setGridColumns] = useState(() => {
    if (typeof window === 'undefined') return 6;
    if (window.innerWidth >= 1280) return 6;
    if (window.innerWidth >= 768) return 3;
    return 1;
  });

  useEffect(() => {
    const updateCols = () => {
      const w = window.innerWidth;
      setGridColumns(w >= 1280 ? 6 : w >= 768 ? 3 : 1);
    };
    window.addEventListener('resize', updateCols);
    return () => window.removeEventListener('resize', updateCols);
  }, []);

  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (typeof w === 'number' && w > 0) {
        setGridWidth(Math.round(w));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeTab, selectedApps.length]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const weatherState = useWeather();
  const WeatherIcon = weatherState.icon;

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Первоначальная синхронизация с Supabase (с изоляцией по user_id для авторизованных)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let cancelled = false;

    async function loadInitialData() {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id || null;
        if (!cancelled) setAuthUserId(userId);

        const settingsQuery = supabase
          .from('workspace_settings')
          .select('selected_apps, widget_order, ui_config');

        const [settingsRes, notesRes] = await Promise.all([
          userId
            ? settingsQuery.eq('user_id', userId).maybeSingle()
            : settingsQuery.eq('workspace_key', WORKSPACE_KEY).maybeSingle(),
          supabase
            .from('workspace_notes')
            .select('id, workspace_key, text, done, created_at')
            .eq('workspace_key', WORKSPACE_KEY)
            .order('created_at', { ascending: false }),
        ]);

        if (cancelled) return;
        if (settingsRes.error) throw settingsRes.error;
        if (notesRes.error) throw notesRes.error;

        if (settingsRes.data) {
          if (settingsRes.data.ui_config && typeof settingsRes.data.ui_config === 'object') {
            extraUiConfigRef.current = {
              ...extraUiConfigRef.current,
              ...settingsRes.data.ui_config,
            };
          }
          if (Array.isArray(settingsRes.data.selected_apps)) {
            const sanitized = sanitizeSelectedApps(settingsRes.data.selected_apps);
            setSelectedApps(sanitized);
            saveCachedApps(sanitized);
          }
          if (Array.isArray(settingsRes.data.widget_order)) {
            const cleanOrder = settingsRes.data.widget_order.filter((id) => VALID_APP_IDS.has(id));
            setWidgetOrder(cleanOrder);
            saveWidgetOrder(cleanOrder);
          }
          const remotePresets = settingsRes.data.ui_config?.custom_presets;
          if (Array.isArray(remotePresets)) {
            setCustomPresets(remotePresets);
            saveCustomPresets(remotePresets);
          }
          const remoteLayouts = settingsRes.data.ui_config?.layouts;
          if (remoteLayouts) {
            const cleanLayouts = sanitizeLayoutsMap(remoteLayouts);
            setWidgetLayouts(cleanLayouts);
            saveWidgetLayouts(cleanLayouts);
          }
        }

        if (Array.isArray(notesRes.data)) {
          setNotes(notesRes.data);
          saveCachedNotes(notesRes.data);
        }

        setSyncStatus('supabase');
        setSyncError('');
      } catch (err) {
        if (cancelled) return;
        setSyncStatus('local');
        setSyncError(err?.message || 'Ошибка подключения к Supabase');
      }
    }

    loadInitialData();

    return () => {
      cancelled = true;
    };
  }, []);

  const syncFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setSyncStatus('local');
      setSyncError('');
      return;
    }

    setIsSyncing(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData?.session?.user?.id || null;
      setAuthUserId(userId);

      const settingsQuery = supabase
        .from('workspace_settings')
        .select('selected_apps, widget_order, ui_config');

      const [settingsRes, notesRes] = await Promise.all([
        userId
          ? settingsQuery.eq('user_id', userId).maybeSingle()
          : settingsQuery.eq('workspace_key', WORKSPACE_KEY).maybeSingle(),
        supabase
          .from('workspace_notes')
          .select('id, workspace_key, text, done, created_at')
          .eq('workspace_key', WORKSPACE_KEY)
          .order('created_at', { ascending: false }),
      ]);

      if (settingsRes.error) throw settingsRes.error;
      if (notesRes.error) throw notesRes.error;

      if (settingsRes.data) {
        if (settingsRes.data.ui_config && typeof settingsRes.data.ui_config === 'object') {
          extraUiConfigRef.current = {
            ...extraUiConfigRef.current,
            ...settingsRes.data.ui_config,
          };
        }
        if (Array.isArray(settingsRes.data.selected_apps)) {
          const sanitized = sanitizeSelectedApps(settingsRes.data.selected_apps);
          setSelectedApps(sanitized);
          saveCachedApps(sanitized);
        }
        if (Array.isArray(settingsRes.data.widget_order)) {
          const cleanOrder = settingsRes.data.widget_order.filter((id) => VALID_APP_IDS.has(id));
          setWidgetOrder(cleanOrder);
          saveWidgetOrder(cleanOrder);
        }
        const remotePresets = settingsRes.data.ui_config?.custom_presets;
        if (Array.isArray(remotePresets)) {
          setCustomPresets(remotePresets);
          saveCustomPresets(remotePresets);
        }
        const remoteLayouts = settingsRes.data.ui_config?.layouts;
        if (remoteLayouts) {
          const cleanLayouts = sanitizeLayoutsMap(remoteLayouts);
          setWidgetLayouts(cleanLayouts);
          saveWidgetLayouts(cleanLayouts);
        }
      }

      if (Array.isArray(notesRes.data)) {
        setNotes(notesRes.data);
        saveCachedNotes(notesRes.data);
      }

      setSyncStatus('supabase');
      setSyncError('');
    } catch (err) {
      setSyncStatus('local');
      setSyncError(err?.message || 'Ошибка подключения к Supabase');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveNexusSettings(next);
      return next;
    });
  }, []);

  const toggleTimeMode = () => {
    if (themeSwitchTimerRef.current) clearTimeout(themeSwitchTimerRef.current);
    setThemeSwitching(true);
    themeSwitchTimerRef.current = setTimeout(() => {
      setThemeSwitching(false);
    }, 720);
    updateSettings({ timeMode: settings.timeMode === 'day' ? 'night' : 'day' });
  };

  const persistWorkspaceSettings = useCallback(
    async ({
      nextApps = selectedApps,
      nextOrder = widgetOrder,
      nextPresets = customPresets,
      nextLayouts = widgetLayouts,
    }) => {
      setSelectedApps(nextApps);
      saveCachedApps(nextApps);
      setWidgetOrder(nextOrder);
      saveWidgetOrder(nextOrder);
      setCustomPresets(nextPresets);
      saveCustomPresets(nextPresets);
      setWidgetLayouts(nextLayouts);
      saveWidgetLayouts(nextLayouts);

      if (!isSupabaseConfigured || !supabase) return;

      try {
        const serializedLayouts = serializeLayouts(
          nextOrder.length > 0 ? nextOrder : nextApps,
          nextLayouts,
          getDefaultWidgetLayout,
        );

        const row = {
          workspace_key: authUserId ? `user:${authUserId}` : WORKSPACE_KEY,
          selected_apps: nextApps,
          widget_order: nextOrder,
          ui_config: {
            ...extraUiConfigRef.current,
            custom_presets: nextPresets,
            layouts: serializedLayouts,
          },
          updated_at: new Date().toISOString(),
          ...(authUserId ? { user_id: authUserId } : {}),
        };

        const { error } = await supabase
          .from('workspace_settings')
          .upsert(row, { onConflict: 'workspace_key' });
        if (error) throw error;
        setSyncStatus('supabase');
        setSyncError('');
      } catch (err) {
        setSyncStatus('local');
        setSyncError(err?.message || 'Не удалось сохранить настройки в Supabase');
      }
    },
    [selectedApps, widgetOrder, customPresets, widgetLayouts, authUserId],
  );

  const persistSelectedApps = useCallback(
    (nextApps) => persistWorkspaceSettings({ nextApps }),
    [persistWorkspaceSettings],
  );

  const handleResizeWidget = useCallback(
    (widgetId, nextSize) => {
      const nextLayouts = {
        ...widgetLayouts,
        [widgetId]: nextSize,
      };
      persistWorkspaceSettings({ nextLayouts });
    },
    [widgetLayouts, persistWorkspaceSettings],
  );

  const handleResetWidgetSize = useCallback(
    (widgetId) => {
      const nextLayouts = { ...widgetLayouts };
      delete nextLayouts[widgetId];
      persistWorkspaceSettings({ nextLayouts });
    },
    [widgetLayouts, persistWorkspaceSettings],
  );

  const handleApplyPreset = useCallback(
    (preset) => {
      const apps = filterValidPresetApps(preset.apps, VALID_APP_IDS);
      const nextLayouts = { ...widgetLayouts };
      if (preset.layouts && typeof preset.layouts === 'object') {
        const presetLayouts = sanitizeLayoutsMap(preset.layouts);
        for (const id of apps) {
          if (presetLayouts[id]) {
            nextLayouts[id] = presetLayouts[id];
          }
        }
      }

      setActivePresetId(preset.id);
      setActiveTab('hub');
      persistWorkspaceSettings({
        nextApps: apps,
        nextOrder: apps,
        nextLayouts,
      });

      if (preset.openNotes) {
        setSettingsOpen(false);
        setNotesOpen(true);
      }

      setPresetNotice('');
    },
    [widgetLayouts, persistWorkspaceSettings],
  );

  const handleSaveCustomPreset = useCallback(
    (e) => {
      e.preventDefault();
      const label = presetNameDraft.trim();
      if (!label || selectedApps.length === 0) return;

      const rank = new Map(widgetOrder.map((id, idx) => [id, idx]));
      const orderedSelection = [...selectedApps].sort(
        (a, b) => (rank.has(a) ? rank.get(a) : 1000) - (rank.has(b) ? rank.get(b) : 1000),
      );
      const snapshotLayouts = {};
      for (const id of orderedSelection) {
        snapshotLayouts[id] = widgetLayouts[id] || getDefaultWidgetLayout(id);
      }

      const newPreset = {
        id: `custom-${Math.random().toString(36).slice(2, 8)}`,
        label,
        apps: orderedSelection,
        layouts: snapshotLayouts,
        openNotes: false,
      };
      const nextPresets = [...customPresets, newPreset];
      persistWorkspaceSettings({ nextPresets });
      setActivePresetId(newPreset.id);
      setPresetNameDraft('');
      setSavingPreset(false);
      setPresetNotice(`Пресет «${label}» сохранён (${orderedSelection.length} видж., с размерами).`);
    },
    [presetNameDraft, selectedApps, widgetOrder, widgetLayouts, customPresets, persistWorkspaceSettings],
  );

  const handleDeleteCustomPreset = useCallback(
    (presetId) => {
      const nextPresets = customPresets.filter((p) => p.id !== presetId);
      persistWorkspaceSettings({ nextPresets });
      if (activePresetId === presetId) setActivePresetId(null);
    },
    [customPresets, activePresetId, persistWorkspaceSettings],
  );

  const toggleApp = (appId) => {
    const exists = selectedApps.includes(appId);
    const next = exists
      ? selectedApps.filter((id) => id !== appId)
      : [...selectedApps, appId];
    persistSelectedApps(next);
  };

  const handleAddNote = async (text) => {
    const tempId = `local-${Date.now()}`;
    const optimistic = {
      id: tempId,
      workspace_key: WORKSPACE_KEY,
      text,
      done: false,
      created_at: new Date().toISOString(),
    };

    setNotes((prev) => {
      const next = [optimistic, ...prev];
      saveCachedNotes(next);
      return next;
    });

    if (!isSupabaseConfigured || !supabase) return;

    try {
      const { data, error } = await supabase
        .from('workspace_notes')
        .insert({
          workspace_key: WORKSPACE_KEY,
          text,
          done: false,
        })
        .select('id, workspace_key, text, done, created_at')
        .single();

      if (error) throw error;

      setNotes((prev) => {
        const next = prev.map((n) => (n.id === tempId ? data : n));
        saveCachedNotes(next);
        return next;
      });
      setSyncStatus('supabase');
      setSyncError('');
    } catch (err) {
      setSyncStatus('local');
      setSyncError(err?.message || 'Не удалось добавить заметку в Supabase');
    }
  };

  const handleToggleNote = async (noteId) => {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    const nextDone = !target.done;

    setNotes((prev) => {
      const next = prev.map((n) => (n.id === noteId ? { ...n, done: nextDone } : n));
      saveCachedNotes(next);
      return next;
    });

    if (!isSupabaseConfigured || !supabase || String(noteId).startsWith('local-')) return;

    try {
      const { error } = await supabase
        .from('workspace_notes')
        .update({ done: nextDone })
        .eq('id', noteId)
        .eq('workspace_key', WORKSPACE_KEY);

      if (error) throw error;
      setSyncStatus('supabase');
      setSyncError('');
    } catch (err) {
      setSyncStatus('local');
      setSyncError(err?.message || 'Не удалось обновить заметку в Supabase');
    }
  };

  const handleDeleteNote = async (noteId) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== noteId);
      saveCachedNotes(next);
      return next;
    });

    if (!isSupabaseConfigured || !supabase || String(noteId).startsWith('local-')) return;

    try {
      const { error } = await supabase
        .from('workspace_notes')
        .delete()
        .eq('id', noteId)
        .eq('workspace_key', WORKSPACE_KEY);

      if (error) throw error;
      setSyncStatus('supabase');
      setSyncError('');
    } catch (err) {
      setSyncStatus('local');
      setSyncError(err?.message || 'Не удалось удалить заметку в Supabase');
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const effectiveTimeOfDay = settings.timeMode === 'day' ? 'day' : 'night';
  const isDay = effectiveTimeOfDay === 'day';

  const activeWidgets = useMemo(() => {
    const enabled = APP_CATALOG.filter(
      (app) => selectedApps.includes(app.id) && WIDGET_REGISTRY[app.id],
    );
    const rank = new Map(widgetOrder.map((id, idx) => [id, idx]));
    return [...enabled].sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id) : 1000 + APP_CATALOG.indexOf(a);
      const rb = rank.has(b.id) ? rank.get(b.id) : 1000 + APP_CATALOG.indexOf(b);
      return ra - rb;
    });
  }, [selectedApps, widgetOrder]);

  const handleDragEnd = useCallback(
    (event) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const currentIds = activeWidgets.map((w) => w.id);
      const oldIndex = currentIds.indexOf(active.id);
      const newIndex = currentIds.indexOf(over.id);
      if (oldIndex === -1 || newIndex === -1) return;

      const reorderedVisible = arrayMove(currentIds, oldIndex, newIndex);
      const rest = widgetOrder.filter((id) => !reorderedVisible.includes(id));
      const nextOrder = [...reorderedVisible, ...rest];
      persistWorkspaceSettings({ nextOrder });
    },
    [activeWidgets, widgetOrder, persistWorkspaceSettings],
  );

  const glassVariables = useMemo(() => {
    const baseOpacity = settings.cardOpacity / 100;
    const effectiveOpacity = isDay ? Math.min(0.66, baseOpacity * 0.88) : baseOpacity;
    return {
      '--nexus-glass-bg': `rgba(${GLASS_BASE_RGB[effectiveTimeOfDay]}, ${effectiveOpacity.toFixed(2)})`,
      '--nexus-glass-border': `rgba(255, 255, 255, ${GLASS_BORDER_ALPHA[effectiveTimeOfDay]})`,
      '--nexus-glass-blur': '12px',
    };
  }, [effectiveTimeOfDay, isDay, settings.cardOpacity]);

  useEffect(() => {
    return () => {
      if (globeTimerRef.current) clearTimeout(globeTimerRef.current);
      if (themeSwitchTimerRef.current) clearTimeout(themeSwitchTimerRef.current);
    };
  }, []);

  const handleEnterHubFromGlobe = useCallback(() => {
    if (globePhase === 'exiting' || globePhase === 'closed') return;
    if (globeTimerRef.current) clearTimeout(globeTimerRef.current);
    setActiveTab('hub');
    setGlobePhase('exiting');
    globeTimerRef.current = setTimeout(() => {
      setGlobePhase('closed');
    }, 680);
  }, [globePhase]);

  const globeMounted = globePhase !== 'closed';
  const globeHidden = globePhase === 'exiting';
  const hubConcealed = globePhase === 'open';

  const weatherTooltip = weatherState.error
    ? `Не удалось обновить (${weatherState.error})${weatherState.updatedLabel ? `. Кэш от ${weatherState.updatedLabel}` : ''}`
    : weatherState.updatedLabel
      ? `Ташкент: ${weatherState.description}. Обновлено в ${weatherState.updatedLabel}. Нажмите для обновления.`
      : 'Нажмите для обновления погоды в Ташкенте';

  return (
    <>
      {/* Главный экран Workspace Hub: симметричный плавный переход со сферой */}
      <div
        style={glassVariables}
        className={`relative isolate min-h-screen w-full overflow-x-hidden p-3.5 sm:p-5 transition-all duration-700 ease-out ${
          isDay ? 'nexus-theme-day text-slate-900' : 'nexus-theme-night text-slate-100'
        } ${themeSwitching ? 'nexus-theme-switching' : ''} ${
          hubConcealed
            ? 'opacity-0 scale-[0.97] pointer-events-none'
            : 'opacity-100 scale-100'
        }`}
        aria-hidden={hubConcealed}
      >
      {/* Не рендерим скрытый фон-пейзаж с blur пока открыта 3D-сфера */}
      {!hubConcealed && (
        <LandscapeBackdrop
          landscapeId={settings.landscapeId}
          timeMode={effectiveTimeOfDay}
          brightness={settings.brightness}
          dimming={settings.dimming}
        />
      )}

      {/* Верхняя панель NEXUS */}
      <header className="nexus-glass relative z-30 mx-auto mb-5 flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          {/* Бренд NEXUS */}
          <div className="flex items-center gap-2.5 shrink-0">
            <NexusLogo size={36} animated />
            <div className="leading-none">
              <div className="text-sm font-bold tracking-[0.22em] text-white">NEXUS</div>
              <div className="hidden sm:block text-[9px] uppercase tracking-[0.18em] text-slate-300/75 mt-0.5">
                Workspace
              </div>
            </div>
          </div>

          {/* Часы и дата (изолированный компонент — не перерисовывает весь сайт каждую секунду) */}
          <LiveClock />

          {/* Живая погода в Ташкенте (Open-Meteo) */}
          <button
            type="button"
            onClick={weatherState.refresh}
            title={weatherTooltip}
            className="hidden lg:flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-xs text-slate-200 transition hover:bg-white/[0.12] hover:border-white/25"
          >
            <WeatherIcon
              className={`w-4 h-4 shrink-0 ${
                weatherState.error ? 'text-amber-300' : 'text-sky-300'
              }`}
            />
            <span className="text-slate-300/90">Ташкент:</span>
            <span className="font-semibold font-mono text-white">
              {weatherState.weather ? `${weatherState.weather.temperature > 0 ? '+' : ''}${weatherState.weather.temperature}°C` : '…'}
            </span>
            <span className="hidden xl:inline text-slate-300/80">
              {weatherState.description}
            </span>
            {weatherState.loading && (
              <RefreshCw className="w-3 h-3 animate-spin text-sky-300" />
            )}
          </button>
        </div>

        {/* Две вкладки */}
        <nav className="inline-flex rounded-xl border border-white/12 bg-black/25 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition ${
              activeTab === 'catalog'
                ? isDay
                  ? 'nexus-nav-active'
                  : 'bg-white/16 text-white shadow-sm ring-1 ring-white/15'
                : 'text-slate-300/80 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Выбор приложений
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hub')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition ${
              activeTab === 'hub'
                ? isDay
                  ? 'nexus-nav-active'
                  : 'bg-white/16 text-white shadow-sm ring-1 ring-white/15'
                : 'text-slate-300/80 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Рабочий хаб
            <span className="ml-0.5 rounded-full bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
              {activeWidgets.length}
            </span>
          </button>
        </nav>

        {/* Действия справа */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <AmbientMenuButton />

          <button
            type="button"
            onClick={toggleTimeMode}
            aria-label={isDay ? 'Переключить на ночной пейзаж' : 'Переключить на дневной пейзаж'}
            title="Переключить режим День / Ночь"
            className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              isDay
                ? 'border-amber-300/40 bg-amber-400/18 text-amber-100 hover:bg-amber-400/28'
                : 'border-sky-300/35 bg-sky-500/18 text-sky-100 hover:bg-sky-500/28'
            }`}
          >
            {isDay ? (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-sky-300" />
            )}
            <span>{isDay ? 'День' : 'Ночь'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNotesOpen(false);
              setSettingsOpen((v) => !v);
            }}
            aria-label="Открыть настройки"
            title="Настройки оформления и интерфейса"
            className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
              settingsOpen
                ? 'border-sky-400/50 bg-sky-500/25 text-sky-200'
                : 'border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.16]'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/[0.16]"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {isFullscreen ? 'Свернуть' : 'Развернуть'}
            </span>
          </button>
        </div>
      </header>

      {/* Основная область */}
      <main className="relative z-10 mx-auto max-w-[1600px] pr-7">
        {/* Вкладка «Выбор приложений» */}
        {activeTab === 'catalog' && (
          <section className="flex flex-col gap-5">
            <div className="nexus-glass nexus-glass-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Выбор приложений
                </h1>
                <p className="mt-1 text-sm text-slate-300/85">
                  Соберите своё пространство NEXUS из нужных виджетов. Заметки синхронизируются в закладке справа.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => persistSelectedApps(APP_CATALOG.map((app) => app.id))}
                  className="rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.12]"
                >
                  Выбрать все
                </button>
                <button
                  type="button"
                  onClick={() => persistSelectedApps([])}
                  className="rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.12]"
                >
                  Снять все
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('hub')}
                  className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-sky-900/30 transition hover:bg-sky-500"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Открыть рабочий хаб
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {APP_CATALOG.map((app) => {
                const Icon = app.icon;
                const enabled = selectedApps.includes(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => toggleApp(app.id)}
                    className={`nexus-glass nexus-glass-card group text-left transition-all ${
                      enabled
                        ? '!border-sky-300/45 ring-1 ring-sky-400/20'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-200 group-hover:scale-105 ${app.accent}`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                          enabled
                            ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                            : 'border-white/25 bg-white/5 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    </div>

                    <h3 className="mt-4 text-base font-semibold text-white">
                      {app.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300/80">
                      {app.description}
                    </p>

                    <div className="mt-4 flex items-center justify-between">
                      <span
                        className={`text-[11px] font-medium ${
                          enabled ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        {enabled ? 'Включено в хабе' : 'Отключено'}
                      </span>
                      <span className="text-[11px] font-semibold text-sky-300">
                        {enabled ? 'Убрать' : 'Добавить'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Вкладка «Рабочий хаб»: остаётся смонтированной (hidden), чтобы музыка и таймер
            не прерывались при переходе на «Выбор приложений» или 3D-сферу. */}
        <div
          className={activeTab === 'hub' ? 'space-y-4' : 'hidden'}
          aria-hidden={activeTab !== 'hub'}
        >
          {/* Панель пресетов рабочих столов: Учёба / Код / Отдых + свои наборы */}
          <div className="nexus-glass flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Пресеты:
              </span>
              {BUILTIN_PRESETS.map((preset) => {
                const PresetIcon = preset.icon;
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    title={preset.description}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? 'border-sky-300/50 bg-sky-500/25 text-white ring-1 ring-sky-400/25'
                        : 'border-white/10 bg-white/[0.05] text-slate-200 hover:border-white/25 hover:bg-white/[0.1]'
                    }`}
                  >
                    <PresetIcon className="w-3.5 h-3.5 text-sky-300" />
                    {preset.label}
                  </button>
                );
              })}

              {customPresets.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs transition ${
                      isActive
                        ? 'border-emerald-300/45 bg-emerald-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="inline-flex items-center gap-1.5 font-medium"
                    >
                      <Bookmark className="w-3 h-3 text-emerald-300" />
                      {preset.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomPreset(preset.id)}
                      aria-label={`Удалить пресет ${preset.label}`}
                      className="ml-0.5 text-slate-500 transition hover:text-rose-400"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {savingPreset ? (
                <form onSubmit={handleSaveCustomPreset} className="flex items-center gap-1.5">
                  <input
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    placeholder="Название пресета..."
                    autoFocus
                    className="w-40 rounded-xl border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={!presetNameDraft.trim() || selectedApps.length === 0}
                    className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-sky-500 disabled:opacity-45"
                  >
                    Сохранить
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSavingPreset(false);
                      setPresetNameDraft('');
                    }}
                    className="rounded-xl border border-white/10 p-1.5 text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setSavingPreset(true)}
                  disabled={selectedApps.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-300/35 hover:bg-sky-500/15 hover:text-white disabled:opacity-40"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-sky-300" />
                  Сохранить текущий набор
                </button>
              )}
            </div>
          </div>

          {presetNotice && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/15 px-4 py-2 text-xs text-amber-100 backdrop-blur-md">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
                <span>{presetNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setPresetNotice('')}
                className="text-amber-200/70 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeWidgets.length === 0 ? (
            <section className="nexus-glass nexus-glass-card flex flex-col items-center justify-center py-16 text-center">
              <LayoutGrid className="w-10 h-10 mb-3 text-slate-400" />
              <h2 className="text-lg font-semibold text-white">В рабочем хабе пока пусто</h2>
              <p className="mt-1 text-sm max-w-md text-slate-300/85">
                Включите хотя бы один виджет на вкладке «Выбор приложений» или выберите пресет выше.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="mt-5 flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Перейти к выбору приложений
              </button>
            </section>
          ) : (
            <DndContext
              sensors={sensors}
              modifiers={DND_MODIFIERS}
              autoScroll={DND_AUTO_SCROLL}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={activeWidgets.map((app) => app.id)}
                strategy={rectSortingStrategy}
              >
                <section ref={gridRef} className="nexus-bento-grid">
                  {activeWidgets.map((app) => {
                    const Component = WIDGET_REGISTRY[app.id];
                    const defaults = getDefaultWidgetLayout(app.id);
                    const layout = widgetLayouts[app.id] || defaults;
                    return (
                      <SortableWidgetCard
                        key={app.id}
                        id={app.id}
                        colSpan={layout.colSpan}
                        rowSpan={layout.rowSpan}
                        gridColumns={gridColumns}
                        gridWidth={gridWidth}
                        onResize={handleResizeWidget}
                        onResetSize={handleResetWidgetSize}
                      >
                        <Component dark={!isDay} onAddNote={handleAddNote} />
                      </SortableWidgetCard>
                    );
                  })}
                </section>
              </SortableContext>
            </DndContext>
          )}
        </div>
      </main>

      {/* Фиксированная выдвижная закладка заметок справа */}
      <NotesDrawer
        open={notesOpen}
        hidden={settingsOpen}
        onToggle={() => {
          setSettingsOpen(false);
          setNotesOpen((v) => !v);
        }}
        notes={notes}
        onAddNote={handleAddNote}
        onToggleNote={handleToggleNote}
        onDeleteNote={handleDeleteNote}
        syncStatus={syncStatus}
        syncError={syncError}
        isSyncing={isSyncing}
        onRefresh={syncFromSupabase}
      />

      {/* Выдвижная панель настроек NEXUS */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdate={updateSettings}
      />
      </div>

      {/* Стартовая стеклянная 3D-сфера (после входа на главную страницу закрывается) */}
      {globeMounted && (
        <HexGlobeSelector
          apps={APP_CATALOG}
          selectedApps={selectedApps}
          onToggleApp={toggleApp}
          onEnterHub={handleEnterHubFromGlobe}
          hidden={globeHidden}
          animated
        />
      )}
    </>
  );
}
