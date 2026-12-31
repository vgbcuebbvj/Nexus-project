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
  Snowflake,
  StickyNote,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import AmbientMenuButton from './components/AmbientMenuButton';
import AuthButton from './components/AuthButton';
import AuthModal from './components/AuthModal';
import HexGlobeSelector from './components/HexGlobeSelector';
import NewYearBackdrop from './components/NewYearBackdrop';
import NewYearCountdown from './components/NewYearCountdown';
import NexusLogo from './components/NexusLogo';
import SettingsDrawer from './components/SettingsDrawer';
import SnowfallOverlay from './components/SnowfallOverlay';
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
import { useAuth } from './context/AuthContext';
import { useSnowAccumulation } from './hooks/useSnowAccumulation';
import { useWeather } from './hooks/useWeather';
import {
  STORAGE_KEYS,
  hasUserMigrated,
  isCloudReadyForUser,
  markUserMigrated,
  readScopedJson,
  setCloudReadyUser,
  writeScopedJson,
} from './lib/scopedStorage';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { APP_CATALOG, WIDGET_REGISTRY, getDefaultWidgetLayout } from './widgets';

const MAP_STORAGE_KEY = STORAGE_KEYS.mapState;
const AMBIENT_STORAGE_KEY = STORAGE_KEYS.ambientState;
const STORAGE_APPS_KEY = STORAGE_KEYS.selectedApps;
const STORAGE_NOTES_KEY = STORAGE_KEYS.notes;
const ONBOARDING_DONE_KEY = 'nexus_onboarding_done_v1';
const NEW_YEAR_MODE_KEY = 'nexus_new_year_mode_v1';

function loadNewYearMode() {
  try {
    return localStorage.getItem(NEW_YEAR_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveNewYearMode(enabled) {
  try {
    localStorage.setItem(NEW_YEAR_MODE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

function loadOnboardingDone() {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveOnboardingDone() {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

function createNoteId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `note-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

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

function loadCachedApps(userId = null) {
  const parsed = readScopedJson(STORAGE_APPS_KEY, userId);
  if (!Array.isArray(parsed)) return DEFAULT_SELECTED_APPS;
  return sanitizeSelectedApps(parsed);
}

function saveCachedApps(apps, userId = null) {
  writeScopedJson(STORAGE_APPS_KEY, apps, userId);
}

function loadCachedNotes(userId = null) {
  const parsed = readScopedJson(STORAGE_NOTES_KEY, userId);
  return Array.isArray(parsed) ? parsed : DEFAULT_NOTES;
}

function saveCachedNotes(notes, userId = null) {
  writeScopedJson(STORAGE_NOTES_KEY, notes, userId);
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
    <div className="flex items-baseline gap-2 border-l border-white/15 pl-2.5 sm:pl-3.5">
      <span className="font-mono text-base sm:text-xl lg:text-2xl font-bold tracking-wider text-white whitespace-nowrap">
        {formatClock(now)}
      </span>
      <span className="hidden md:inline text-xs font-medium capitalize text-slate-300/90 whitespace-nowrap">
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
        style={open ? undefined : { right: 'env(safe-area-inset-right, 0px)' }}
        className={`fixed top-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 sm:gap-2 rounded-l-2xl border border-r-0 border-white/15 bg-slate-950/88 px-1.5 py-3 sm:px-2.5 sm:py-4 text-white shadow-2xl backdrop-blur-xl transition-all duration-300 hover:bg-slate-900 ${
          open ? 'right-[min(24rem,100vw)] z-50' : ''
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
        className={`nexus-safe-drawer fixed top-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-white/15 bg-slate-950/90 text-slate-100 shadow-2xl backdrop-blur-2xl transition-transform duration-300 ease-out ${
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
  const [isNewYearMode, setIsNewYearMode] = useState(loadNewYearMode);
  const rootContainerRef = useRef(null);
  const dragShakeRef = useRef({ lastX: 0, lastDir: 0, flips: 0, resetAt: 0 });
  const [guestOnboardingDone, setGuestOnboardingDone] = useState(loadOnboardingDone);
  // open | exiting | closed (после входа на главную страницу сфера закрыта и не редактируется)
  const [globePhase, setGlobePhase] = useState(() =>
    loadOnboardingDone() ? 'closed' : 'open',
  );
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
  const { userId: authUserId, authLoading, updateSyncMeta } = useAuth();
  const [notes, setNotes] = useState(loadCachedNotes);
  const [syncStatus, setSyncStatus] = useState('local'); // supabase | local
  const [syncError, setSyncError] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  const selectedAppsRef = useRef(selectedApps);
  const widgetOrderRef = useRef(widgetOrder);
  const widgetLayoutsRef = useRef(widgetLayouts);
  const customPresetsRef = useRef(customPresets);
  const notesRef = useRef(notes);

  useEffect(() => {
    selectedAppsRef.current = selectedApps;
  }, [selectedApps]);
  useEffect(() => {
    widgetOrderRef.current = widgetOrder;
  }, [widgetOrder]);
  useEffect(() => {
    widgetLayoutsRef.current = widgetLayouts;
  }, [widgetLayouts]);
  useEffect(() => {
    customPresetsRef.current = customPresets;
  }, [customPresets]);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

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
    if (window.innerWidth >= 1024) return 3;
    if (window.innerWidth >= 640) return 2;
    return 1;
  });

  useEffect(() => {
    const updateCols = () => {
      const w = window.innerWidth;
      setGridColumns(w >= 1280 ? 6 : w >= 1024 ? 3 : w >= 640 ? 2 : 1);
    };
    const onOrientation = () => {
      setTimeout(updateCols, 100);
    };
    window.addEventListener('resize', updateCols);
    window.addEventListener('orientationchange', onOrientation);
    window.visualViewport?.addEventListener('resize', updateCols);
    return () => {
      window.removeEventListener('resize', updateCols);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', updateCols);
    };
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

  const syncInFlightRef = useRef(false);
  const updateSyncMetaRef = useRef(updateSyncMeta);
  useEffect(() => {
    updateSyncMetaRef.current = updateSyncMeta;
  }, [updateSyncMeta]);

  // Синхронизация с Supabase только для авторизованных пользователей:
  // - при первом входе (нет облачной строки workspace_settings) переносим все локальные данные в облако;
  // - при повторном входе или входе с другого устройства загружаем облачные данные в интерфейс и localStorage.
  const syncFromSupabase = useCallback(
    async ({ allowFirstUpload = true } = {}) => {
      if (!isSupabaseConfigured || !supabase || !authUserId) {
        // Гостевой режим: восстанавливаем гостевые данные из отдельных ключей localStorage
        setCloudReadyUser(null);
        extraUiConfigRef.current = {};
        setSelectedApps(loadCachedApps(null));
        setWidgetOrder(loadWidgetOrder());
        setWidgetLayouts(loadWidgetLayouts());
        setCustomPresets(loadCustomPresets());
        setNotes(loadCachedNotes(null));
        setSyncStatus('local');
        setSyncError('');
        updateSyncMetaRef.current({ status: 'local', error: '' });
        return;
      }

      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;

      const workspaceKey = `user:${authUserId}`;
      setIsSyncing(true);
      updateSyncMetaRef.current({ status: 'syncing', error: '' });

      try {
        // 1. Сначала всегда загружаем облачные настройки и заметки по user_id
        const [settingsRes, notesRes] = await Promise.all([
          supabase
            .from('workspace_settings')
            .select('selected_apps, widget_order, ui_config')
            .eq('user_id', authUserId)
            .maybeSingle(),
          supabase
            .from('workspace_notes')
            .select('id, workspace_key, user_id, text, done, created_at')
            .eq('user_id', authUserId)
            .order('created_at', { ascending: false }),
        ]);

        if (settingsRes.error) throw settingsRes.error;
        if (notesRes.error) throw notesRes.error;

        const remoteSettings = settingsRes.data || null;
        const remoteNotes = Array.isArray(notesRes.data) ? notesRes.data : [];
        const hasCloudData = Boolean(remoteSettings) || remoteNotes.length > 0;
        const alreadyMigrated = hasUserMigrated(authUserId);

        let mapStateForWidgets = null;
        let ambientStateForWidgets = null;

        // 2. Миграцию localStorage -> Supabase делаем ТОЛЬКО если:
        //    - в облаке ещё нет ни настроек, ни заметок
        //    - флаг миграции для ЭТОГО user_id ещё не выставлен
        if (!hasCloudData && !alreadyMigrated && allowFirstUpload) {
          // Читаем строго ГОСТЕВЫЕ ключи (никогда — кэш другого аккаунта)
          const guestApps = loadCachedApps(null);
          const guestOrder = loadWidgetOrder().filter((id) => VALID_APP_IDS.has(id));
          const guestPresets = loadCustomPresets();
          const guestLayouts = loadWidgetLayouts();
          const guestNotes = loadCachedNotes(null);
          const guestMapState = readScopedJson(MAP_STORAGE_KEY, null);
          const guestAmbientRaw = readScopedJson(AMBIENT_STORAGE_KEY, null);
          const guestAmbientPrefs =
            guestAmbientRaw && typeof guestAmbientRaw === 'object'
              ? {
                  volume: Number.isFinite(Number(guestAmbientRaw.volume))
                    ? Math.max(0, Math.min(1, Number(guestAmbientRaw.volume)))
                    : 0.45,
                  autoFade:
                    typeof guestAmbientRaw.autoFade === 'boolean'
                      ? guestAmbientRaw.autoFade
                      : true,
                }
              : { volume: 0.45, autoFade: true };

          const nextUiConfig = {
            custom_presets: guestPresets,
            layouts: serializeLayouts(
              guestOrder.length > 0 ? guestOrder : guestApps,
              guestLayouts,
              getDefaultWidgetLayout,
            ),
            ...(guestMapState ? { map_state: guestMapState } : {}),
            ambient_state: guestAmbientPrefs,
          };

          const { error: upsertErr } = await supabase
            .from('workspace_settings')
            .upsert(
              {
                workspace_key: workspaceKey,
                user_id: authUserId,
                selected_apps: guestApps,
                widget_order: guestOrder,
                ui_config: nextUiConfig,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'workspace_key' },
            );

          if (upsertErr) throw upsertErr;

          extraUiConfigRef.current = nextUiConfig;
          setSelectedApps(guestApps);
          saveCachedApps(guestApps, authUserId);
          setWidgetOrder(guestOrder);
          writeScopedJson(STORAGE_KEYS.widgetOrder, guestOrder, authUserId);
          setCustomPresets(guestPresets);
          writeScopedJson(STORAGE_KEYS.customPresets, guestPresets, authUserId);
          setWidgetLayouts(guestLayouts);
          writeScopedJson(STORAGE_KEYS.widgetLayouts, guestLayouts, authUserId);

          if (guestMapState) {
            mapStateForWidgets = guestMapState;
            writeScopedJson(MAP_STORAGE_KEY, guestMapState, authUserId);
          }
          ambientStateForWidgets = guestAmbientPrefs;
          writeScopedJson(
            AMBIENT_STORAGE_KEY,
            { ...(guestAmbientRaw || {}), ...guestAmbientPrefs },
            authUserId,
          );

          const notesToInsert = guestNotes
            .filter((n) => typeof n?.text === 'string' && n.text.trim())
            .map((n) => ({
              id: createNoteId(),
              workspace_key: workspaceKey,
              user_id: authUserId,
              text: n.text.trim(),
              done: Boolean(n.done),
              created_at: n.created_at || new Date().toISOString(),
            }));

          if (notesToInsert.length > 0) {
            const { data: insertedNotes, error: insertErr } = await supabase
              .from('workspace_notes')
              .insert(notesToInsert)
              .select('id, workspace_key, user_id, text, done, created_at')
              .order('created_at', { ascending: false });

            if (insertErr) throw insertErr;
            if (Array.isArray(insertedNotes)) {
              setNotes(insertedNotes);
              saveCachedNotes(insertedNotes, authUserId);
            }
          } else {
            setNotes([]);
            saveCachedNotes([], authUserId);
          }

          markUserMigrated(authUserId);
        } else {
          // 3. Приоритет облака (повторный вход / второе устройство / очищенный браузер)
          if (remoteSettings) {
            const remoteUiConfig =
              remoteSettings.ui_config && typeof remoteSettings.ui_config === 'object'
                ? remoteSettings.ui_config
                : {};
            extraUiConfigRef.current = { ...remoteUiConfig };

            if (Array.isArray(remoteSettings.selected_apps)) {
              const sanitized = sanitizeSelectedApps(remoteSettings.selected_apps);
              setSelectedApps(sanitized);
              saveCachedApps(sanitized, authUserId);
            }
            if (Array.isArray(remoteSettings.widget_order)) {
              const cleanOrder = remoteSettings.widget_order.filter((id) =>
                VALID_APP_IDS.has(id),
              );
              setWidgetOrder(cleanOrder);
              writeScopedJson(STORAGE_KEYS.widgetOrder, cleanOrder, authUserId);
            }
            if (Array.isArray(remoteUiConfig.custom_presets)) {
              setCustomPresets(remoteUiConfig.custom_presets);
              writeScopedJson(
                STORAGE_KEYS.customPresets,
                remoteUiConfig.custom_presets,
                authUserId,
              );
            }
            if (remoteUiConfig.layouts) {
              const cleanLayouts = sanitizeLayoutsMap(remoteUiConfig.layouts);
              setWidgetLayouts(cleanLayouts);
              writeScopedJson(STORAGE_KEYS.widgetLayouts, cleanLayouts, authUserId);
            }
            if (remoteUiConfig.map_state && typeof remoteUiConfig.map_state === 'object') {
              mapStateForWidgets = remoteUiConfig.map_state;
              writeScopedJson(MAP_STORAGE_KEY, remoteUiConfig.map_state, authUserId);
            }
            if (
              remoteUiConfig.ambient_state &&
              typeof remoteUiConfig.ambient_state === 'object'
            ) {
              ambientStateForWidgets = remoteUiConfig.ambient_state;
              const prevAmbient = readScopedJson(AMBIENT_STORAGE_KEY, authUserId) || {};
              writeScopedJson(
                AMBIENT_STORAGE_KEY,
                {
                  ...prevAmbient,
                  volume: Number.isFinite(Number(remoteUiConfig.ambient_state.volume))
                    ? Math.max(0, Math.min(1, Number(remoteUiConfig.ambient_state.volume)))
                    : prevAmbient.volume ?? 0.45,
                  autoFade:
                    typeof remoteUiConfig.ambient_state.autoFade === 'boolean'
                      ? remoteUiConfig.ambient_state.autoFade
                      : prevAmbient.autoFade ?? true,
                },
                authUserId,
              );
            }
          }

          setNotes(remoteNotes);
          saveCachedNotes(remoteNotes, authUserId);
          markUserMigrated(authUserId);
        }

        // Разрешаем виджетам (карты, звук) обновлять ui_config только ПОСЛЕ успешной загрузки облака
        setCloudReadyUser(authUserId);

        // Уведомляем виджеты карт и звука о свежих облачных данных
        window.dispatchEvent(
          new CustomEvent('nexus:cloud-synced', {
            detail: {
              userId: authUserId,
              mapState: mapStateForWidgets,
              ambientState: ambientStateForWidgets,
            },
          }),
        );

        const syncedAt = new Date().toISOString();
        setSyncStatus('supabase');
        setSyncError('');
        updateSyncMetaRef.current({ status: 'synced', error: '', lastSyncedAt: syncedAt });
      } catch (err) {
        // При сетевой ошибке НЕ затираем кэш пустым ответом — сохраняем уже загруженные данные
        const msg = err?.message || 'Ошибка синхронизации с Supabase';
        setSyncStatus('local');
        setSyncError(msg);
        updateSyncMetaRef.current({ status: 'error', error: msg });
      } finally {
        syncInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [authUserId],
  );

  const syncFromSupabaseRef = useRef(syncFromSupabase);
  useEffect(() => {
    syncFromSupabaseRef.current = syncFromSupabase;
  }, [syncFromSupabase]);

  // Автоматическая фоновая синхронизация при входе / выходе (фиксированный массив зависимостей)
  useEffect(() => {
    if (authLoading) return undefined;

    const timer = setTimeout(() => {
      syncFromSupabaseRef.current({ allowFirstUpload: true });
    }, 0);

    return () => clearTimeout(timer);
  }, [authUserId, authLoading]);

  // Ручная синхронизация по кнопке «Синхронизировать сейчас» (фиксированный пустой массив зависимостей)
  useEffect(() => {
    const onManualSync = () => {
      syncFromSupabaseRef.current({ allowFirstUpload: true });
    };
    window.addEventListener('nexus:manual-sync', onManualSync);
    return () => window.removeEventListener('nexus:manual-sync', onManualSync);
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

  const toggleNewYearMode = () => {
    setIsNewYearMode((prev) => {
      const next = !prev;
      saveNewYearMode(next);
      return next;
    });
  };

  const persistWorkspaceSettings = useCallback(
    async ({
      nextApps = selectedApps,
      nextOrder = widgetOrder,
      nextPresets = customPresets,
      nextLayouts = widgetLayouts,
    }) => {
      setSelectedApps(nextApps);
      setWidgetOrder(nextOrder);
      setCustomPresets(nextPresets);
      setWidgetLayouts(nextLayouts);

      if (authUserId) {
        // Для авторизованного пользователя пишем только в изолированный кэш ::user:${authUserId}
        saveCachedApps(nextApps, authUserId);
        writeScopedJson(STORAGE_KEYS.widgetOrder, nextOrder, authUserId);
        writeScopedJson(STORAGE_KEYS.customPresets, nextPresets, authUserId);
        writeScopedJson(STORAGE_KEYS.widgetLayouts, nextLayouts, authUserId);
      } else {
        saveCachedApps(nextApps, null);
        saveWidgetOrder(nextOrder);
        saveCustomPresets(nextPresets);
        saveWidgetLayouts(nextLayouts);
      }

      // Не перезаписываем облачную строку до завершения первичной загрузки облака для этого user_id
      if (!isSupabaseConfigured || !supabase || !authUserId || !isCloudReadyForUser(authUserId)) {
        return;
      }

      try {
        const serializedLayouts = serializeLayouts(
          nextOrder.length > 0 ? nextOrder : nextApps,
          nextLayouts,
          getDefaultWidgetLayout,
        );

        const row = {
          workspace_key: `user:${authUserId}`,
          user_id: authUserId,
          selected_apps: nextApps,
          widget_order: nextOrder,
          ui_config: {
            ...extraUiConfigRef.current,
            custom_presets: nextPresets,
            layouts: serializedLayouts,
          },
          updated_at: new Date().toISOString(),
        };

        const { error } = await supabase
          .from('workspace_settings')
          .upsert(row, { onConflict: 'workspace_key' });
        if (error) throw error;
        setSyncStatus('supabase');
        setSyncError('');
        updateSyncMeta({
          status: 'synced',
          error: '',
          lastSyncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const msg = err?.message || 'Не удалось сохранить настройки в Supabase';
        setSyncStatus('local');
        setSyncError(msg);
        updateSyncMeta({ status: 'error', error: msg });
      }
    },
    [selectedApps, widgetOrder, customPresets, widgetLayouts, authUserId, updateSyncMeta],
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
    const workspaceKey = authUserId ? `user:${authUserId}` : 'default';
    const optimistic = {
      id: tempId,
      workspace_key: workspaceKey,
      ...(authUserId ? { user_id: authUserId } : {}),
      text,
      done: false,
      created_at: new Date().toISOString(),
    };

    setNotes((prev) => {
      const next = [optimistic, ...prev];
      saveCachedNotes(next, authUserId);
      return next;
    });

    if (!isSupabaseConfigured || !supabase || !authUserId) return;

    try {
      const newId = createNoteId();
      const { data, error } = await supabase
        .from('workspace_notes')
        .insert({
          id: newId,
          workspace_key: workspaceKey,
          user_id: authUserId,
          text,
          done: false,
        })
        .select('id, workspace_key, user_id, text, done, created_at')
        .single();

      if (error) throw error;

      setNotes((prev) => {
        const next = prev.map((n) => (n.id === tempId ? data : n));
        saveCachedNotes(next, authUserId);
        return next;
      });
      setSyncStatus('supabase');
      setSyncError('');
      updateSyncMeta({
        status: 'synced',
        error: '',
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err?.message || 'Не удалось добавить заметку в Supabase';
      setSyncStatus('local');
      setSyncError(msg);
      updateSyncMeta({ status: 'error', error: msg });
    }
  };

  const handleToggleNote = async (noteId) => {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    const nextDone = !target.done;

    setNotes((prev) => {
      const next = prev.map((n) => (n.id === noteId ? { ...n, done: nextDone } : n));
      saveCachedNotes(next, authUserId);
      return next;
    });

    if (
      !isSupabaseConfigured ||
      !supabase ||
      !authUserId ||
      String(noteId).startsWith('local-')
    ) {
      return;
    }

    try {
      const { error } = await supabase
        .from('workspace_notes')
        .update({ done: nextDone })
        .eq('id', noteId)
        .eq('user_id', authUserId);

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
      saveCachedNotes(next, authUserId);
      return next;
    });

    if (
      !isSupabaseConfigured ||
      !supabase ||
      !authUserId ||
      String(noteId).startsWith('local-')
    ) {
      return;
    }

    try {
      const { error } = await supabase
        .from('workspace_notes')
        .delete()
        .eq('id', noteId)
        .eq('user_id', authUserId);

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

  const effectiveTimeOfDay = isNewYearMode
    ? 'night'
    : settings.timeMode === 'day'
      ? 'day'
      : 'night';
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
    saveOnboardingDone();
    setGuestOnboardingDone(true);
    setActiveTab('hub');
    setGlobePhase('exiting');
    globeTimerRef.current = setTimeout(() => {
      setGlobePhase('closed');
    }, 680);
  }, [globePhase]);

  // Сфера показывается ТОЛЬКО неавторизованному гостю, который ещё не прошёл онбординг.
  // Пока проверяется сессия Supabase (authLoading), сферу не показываем (без «мигания» на F5).
  const globeMounted =
    !authLoading &&
    !authUserId &&
    (!guestOnboardingDone || globePhase === 'exiting') &&
    globePhase !== 'closed';
  const globeHidden = globePhase === 'exiting';
  const hubConcealed = authLoading || (globeMounted && globePhase === 'open');

  const { triggerShake } = useSnowAccumulation(
    isNewYearMode && !hubConcealed,
    rootContainerRef,
  );

  // Стряхиваем снег при активной тряске перетаскиваемой карточки
  const handleDragMove = useCallback(
    (event) => {
      if (!isNewYearMode) return;
      const dx = event?.delta?.x ?? 0;
      const tracker = dragShakeRef.current;
      const now = performance.now();
      if (now > tracker.resetAt) {
        tracker.flips = 0;
        tracker.lastDir = 0;
      }
      const step = dx - tracker.lastX;
      tracker.lastX = dx;
      if (Math.abs(step) > 16) {
        const dir = step > 0 ? 1 : -1;
        if (tracker.lastDir !== 0 && dir !== tracker.lastDir) {
          tracker.flips += 1;
          tracker.resetAt = now + 700;
          if (tracker.flips >= 2) {
            tracker.flips = 0;
            triggerShake();
          }
        }
        tracker.lastDir = dir;
      }
    },
    [isNewYearMode, triggerShake],
  );

  const weatherTooltip = weatherState.error
    ? `Не удалось обновить (${weatherState.error})${weatherState.updatedLabel ? `. Кэш от ${weatherState.updatedLabel}` : ''}`
    : weatherState.updatedLabel
      ? `Ташкент: ${weatherState.description}. Обновлено в ${weatherState.updatedLabel}. Нажмите для обновления.`
      : 'Нажмите для обновления погоды в Ташкенте';

  return (
    <>
      {/* Главный экран Workspace Hub: симметричный плавный переход со сферой */}
      <div
        ref={rootContainerRef}
        style={glassVariables}
        className={`nexus-safe-page relative isolate min-h-[100dvh] w-full overflow-x-hidden transition-all duration-700 ease-out ${
          isDay ? 'nexus-theme-day text-slate-900' : 'nexus-theme-night text-slate-100'
        } ${isNewYearMode ? 'nexus-newyear-mode' : ''} ${
          themeSwitching ? 'nexus-theme-switching' : ''
        } ${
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

      {/* Новогодний зимний фон с северным сиянием и боке + лёгкий canvas-снегопад */}
      {isNewYearMode && !hubConcealed && (
        <>
          <NewYearBackdrop />
          <SnowfallOverlay />
        </>
      )}

      {/* Верхняя панель NEXUS:
          < 640px (телефоны)      -> 2 компактные строки (лого/часы/вкладки сверху, действия снизу)
          640–1199px (планшеты)   -> 1 строка, при нехватке ширины скролл только внутри блока кнопок
          >= 1200px (десктоп)     -> единая строка с полными подписями */}
      <header
        className={`nexus-glass relative z-30 mx-auto mb-4 sm:mb-5 flex max-w-[1600px] flex-wrap sm:flex-nowrap items-center justify-between ${
          isNewYearMode ? 'gap-2 px-3 py-2 sm:gap-2 sm:px-3.5' : 'gap-2 px-3 py-2 sm:gap-2.5 sm:px-4'
        }`}
      >
        <div className={`flex items-center shrink-0 min-w-0 ${isNewYearMode ? 'gap-2' : 'gap-2 sm:gap-3'}`}>
          {/* Бренд NEXUS */}
          <div className="flex items-center gap-2 shrink-0">
            <NexusLogo size={isNewYearMode ? 32 : 34} animated />
            <div className="leading-none hidden md:block">
              <div className="text-sm font-bold tracking-[0.2em] text-white">NEXUS</div>
              <div className="hidden 2xl:block text-[9px] uppercase tracking-[0.18em] text-slate-300/75 mt-0.5">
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
            className="hidden xl:flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 text-xs text-slate-200 transition hover:bg-white/[0.12] hover:border-white/25"
          >
            <WeatherIcon
              className={`w-3.5 h-3.5 shrink-0 ${
                weatherState.error ? 'text-amber-300' : 'text-sky-300'
              }`}
            />
            <span className="font-semibold font-mono text-white">
              {weatherState.weather ? `${weatherState.weather.temperature > 0 ? '+' : ''}${weatherState.weather.temperature}°C` : '…'}
            </span>
            <span className={`text-slate-300/80 ${isNewYearMode ? 'hidden' : 'hidden 2xl:inline'}`}>
              {weatherState.description}
            </span>
            {weatherState.loading && (
              <RefreshCw className="w-3 h-3 animate-spin text-sky-300" />
            )}
          </button>
        </div>

        {/* Две вкладки */}
        <nav className="inline-flex shrink-0 flex-nowrap rounded-xl border border-white/12 bg-black/25 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            title="Выбор приложений"
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg py-1 font-medium transition ${
              isNewYearMode ? 'px-2 text-xs' : 'px-2 sm:px-2.5 xl:px-3 text-xs xl:text-sm'
            } ${
              activeTab === 'catalog'
                ? isDay
                  ? 'nexus-nav-active'
                  : 'bg-white/16 text-white shadow-sm ring-1 ring-white/15'
                : 'text-slate-300/80 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Выбор приложений</span>
            <span className="xl:hidden">Виджеты</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hub')}
            title="Рабочий хаб"
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg py-1 font-medium transition ${
              isNewYearMode ? 'px-2 text-xs' : 'px-2 sm:px-2.5 xl:px-3 text-xs xl:text-sm'
            } ${
              activeTab === 'hub'
                ? isDay
                  ? 'nexus-nav-active'
                  : 'bg-white/16 text-white shadow-sm ring-1 ring-white/15'
                : 'text-slate-300/80 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Рабочий хаб</span>
            <span className="sm:hidden">Хаб</span>
            <span className="ml-0.5 rounded-full bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
              {activeWidgets.length}
            </span>
          </button>
        </nav>

        {/* Действия справа:
            на < 640px переносится аккуратной второй строкой во всю ширину;
            на 640–1023px прокручивается только этот блок (без обрезки всего header);
            на >= 1024px overflow-visible чтобы выпадающее меню звука не обрезалось. */}
        <div
          className={`no-scrollbar flex w-full sm:w-auto sm:shrink items-center justify-between sm:justify-end overflow-x-auto lg:overflow-visible pt-1.5 sm:pt-0 border-t border-white/10 sm:border-t-0 ${
            isNewYearMode ? 'gap-1' : 'gap-1 sm:gap-1.5'
          }`}
        >
          {/* Таймер обратного отсчёта до Нового года (только в новогоднем режиме) */}
          {isNewYearMode && <NewYearCountdown />}

          <AmbientMenuButton />

          <button
            type="button"
            onClick={toggleNewYearMode}
            aria-label={isNewYearMode ? 'Выключить новогодний режим' : 'Включить новогодний режим'}
            title="Новогодний режим (зимние пейзажи, снегопад, сугробы и таймер)"
            className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border text-xs font-semibold transition ${
              isNewYearMode
                ? 'border-cyan-300/50 bg-cyan-400/22 px-2.5 text-cyan-100 shadow-sm shadow-cyan-500/20 hover:bg-cyan-400/30'
                : 'border-white/15 bg-white/[0.08] px-2.5 text-slate-200 hover:border-cyan-300/35 hover:bg-cyan-500/15 hover:text-white'
            }`}
          >
            <Snowflake className={`w-3.5 h-3.5 shrink-0 ${isNewYearMode ? 'text-cyan-200 animate-spin [animation-duration:9s]' : 'text-sky-300'}`} />
            <span className={isNewYearMode ? 'hidden 2xl:inline' : 'hidden xl:inline'}>Новый год</span>
          </button>

          <button
            type="button"
            onClick={toggleTimeMode}
            aria-label={isDay ? 'Переключить на ночной пейзаж' : 'Переключить на дневной пейзаж'}
            title="Переключить режим День / Ночь"
            className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border text-xs font-semibold transition ${
              isNewYearMode ? 'px-2.5' : 'px-2.5 xl:px-3'
            } ${
              isDay
                ? 'border-amber-300/40 bg-amber-400/18 text-amber-100 hover:bg-amber-400/28'
                : 'border-sky-300/35 bg-sky-500/18 text-sky-100 hover:bg-sky-500/28'
            }`}
          >
            {isDay ? (
              <Sun className="w-3.5 h-3.5 shrink-0 text-amber-300" />
            ) : (
              <Moon className="w-3.5 h-3.5 shrink-0 text-sky-300" />
            )}
            <span className={isNewYearMode ? 'hidden 2xl:inline' : 'hidden xl:inline'}>
              {isDay ? 'День' : 'Ночь'}
            </span>
          </button>

          <AuthButton />

          <button
            type="button"
            onClick={() => {
              setNotesOpen(false);
              setSettingsOpen((v) => !v);
            }}
            aria-label="Открыть настройки"
            title="Настройки оформления и интерфейса"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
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
            aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
            title={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
            className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.08] px-2.5 text-xs font-medium text-white transition hover:bg-white/[0.16]"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className={isNewYearMode ? 'hidden 2xl:inline' : 'hidden xl:inline'}>
              {isFullscreen ? 'Свернуть' : 'Развернуть'}
            </span>
          </button>
        </div>
      </header>

      {/* Основная область */}
      <main className="relative z-10 mx-auto max-w-[1600px] pr-0 sm:pr-7">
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
              onDragMove={handleDragMove}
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
                        showSnowCap={isNewYearMode}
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
        onRefresh={() => syncFromSupabase({ allowFirstUpload: true })}
      />

      {/* Выдвижная панель настроек NEXUS */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdate={updateSettings}
      />
      </div>

      {/* Короткий экран проверки сессии Supabase (без мигания 3D-сферы на F5) */}
      {authLoading && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[#0a1420] text-slate-200"
          aria-live="polite"
        >
          <NexusLogo size={52} animated />
          <span className="text-xs font-medium tracking-[0.22em] uppercase text-slate-300/80">
            NEXUS
          </span>
        </div>
      )}

      {/* Модальное окно входа / аккаунта Supabase (не блокирует стартовый экран) */}
      <AuthModal />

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
