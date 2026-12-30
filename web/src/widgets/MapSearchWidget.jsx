import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Database,
  ExternalLink,
  HardDrive,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  STORAGE_KEYS,
  isCloudReadyForUser,
  readScopedJson,
  writeScopedJson,
} from '../lib/scopedStorage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const STORAGE_KEY = STORAGE_KEYS.mapState;
const DEFAULT_CENTER = { lat: 41.2995, lon: 69.2401, label: 'Ташкент, Узбекистан' };
const COORD_REGEX = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/;
const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

function createPinIcon(isDark) {
  const glow = isDark ? 'rgba(56, 189, 248, 0.55)' : 'rgba(2, 132, 199, 0.45)';
  const fill = isDark ? '#38bdf8' : '#0284c7';
  const stroke = isDark ? '#082f49' : '#ffffff';

  return L.divIcon({
    className: 'nexus-map-pin',
    html: `<div style="position:relative;width:28px;height:36px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 10px ${glow});">
      <svg viewBox="0 0 24 32" width="28" height="36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 1C5.925 1 1 5.925 1 12c0 7.75 9.25 17.1 10.22 18.06a1.1 1.1 0 0 0 1.56 0C13.75 29.1 23 19.75 23 12 23 5.925 18.075 1 12 1Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <circle cx="12" cy="12" r="4.2" fill="#ffffff"/>
      </svg>
    </div>`,
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    popupAnchor: [0, -32],
  });
}

function parseCoordinates(input) {
  const match = String(input || '').match(COORD_REGEX);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

function formatCoords(lat, lon) {
  return `${Number(lat).toFixed(6)}, ${Number(lon).toFixed(6)}`;
}

function coordsMatch(a, b) {
  if (!a || !b) return false;
  return Math.abs(a.lat - b.lat) < 0.0001 && Math.abs(a.lon - b.lon) < 0.0001;
}

function shortLabelFromDisplayName(displayName) {
  if (!displayName) return '';
  const parts = String(displayName)
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.slice(0, 2).join(', ') || displayName;
}

function loadLocalMapState(userId = null) {
  const parsed = readScopedJson(STORAGE_KEY, userId);
  if (!parsed || typeof parsed !== 'object') {
    return { favorites: [], lastLocation: null };
  }
  const favorites = Array.isArray(parsed?.favorites)
    ? parsed.favorites.filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          Number.isFinite(Number(item.lat)) &&
          Number.isFinite(Number(item.lon)),
      )
    : [];
  const last = parsed?.lastLocation;
  const lastLocation =
    last && Number.isFinite(Number(last.lat)) && Number.isFinite(Number(last.lon))
      ? {
          lat: Number(last.lat),
          lon: Number(last.lon),
          label: String(last.label || formatCoords(last.lat, last.lon)),
          address: String(last.address || last.label || formatCoords(last.lat, last.lon)),
        }
      : null;
  return { favorites, lastLocation };
}

function saveLocalMapState(state, userId = null) {
  writeScopedJson(STORAGE_KEY, state, userId);
}

function sanitizeRemoteMapState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const favorites = Array.isArray(raw.favorites)
    ? raw.favorites
        .filter(
          (item) =>
            item &&
            Number.isFinite(Number(item.lat)) &&
            Number.isFinite(Number(item.lon)),
        )
        .map((item) => ({
          id: String(item.id || `fav-${item.lat}-${item.lon}`),
          lat: Number(item.lat),
          lon: Number(item.lon),
          label: String(item.label || formatCoords(item.lat, item.lon)),
          address: String(item.address || item.label || formatCoords(item.lat, item.lon)),
        }))
    : [];
  const last = raw.lastLocation;
  const lastLocation =
    last && Number.isFinite(Number(last.lat)) && Number.isFinite(Number(last.lon))
      ? {
          lat: Number(last.lat),
          lon: Number(last.lon),
          label: String(last.label || formatCoords(last.lat, last.lon)),
          address: String(last.address || last.label || formatCoords(last.lat, last.lon)),
        }
      : null;
  return { favorites, lastLocation };
}

function createFavId() {
  return `fav-${Math.random().toString(36).slice(2, 10)}`;
}

export default function MapSearchWidget({ dark = true }) {
  const initialLocal = useMemo(() => loadLocalMapState(), []);

  const [favorites, setFavorites] = useState(initialLocal.favorites);
  const [selectedPlace, setSelectedPlace] = useState(
    initialLocal.lastLocation || {
      lat: DEFAULT_CENTER.lat,
      lon: DEFAULT_CENTER.lon,
      label: DEFAULT_CENTER.label,
      address: DEFAULT_CENTER.label,
      isDefault: true,
    },
  );
  const [syncMode, setSyncMode] = useState('local'); // 'local' | 'supabase'

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reverseLoading, setReverseLoading] = useState(false);
  const [error, setError] = useState('');
  const [emptyState, setEmptyState] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);

  const [containerWidth, setContainerWidth] = useState(460);

  const rootRef = useRef(null);
  const searchWrapRef = useRef(null);
  const mapElRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const searchAbortRef = useRef(null);
  const reverseAbortRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const userIdRef = useRef(null);
  const skipNextDebounceRef = useRef(false);
  const favoritesRef = useRef(initialLocal.favorites);

  useEffect(() => {
    favoritesRef.current = favorites;
  }, [favorites]);

  const isMapDark = Boolean(dark);
  const isCompact = containerWidth < 360;

  // Первоначальная синхронизация избранного и последней точки с Supabase (user_id-изоляция)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let cancelled = false;

    async function loadRemote() {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id || null;
        if (cancelled) return;
        userIdRef.current = userId;

        if (!userId) {
          setSyncMode('local');
          return;
        }

        const { data, error: fetchError } = await supabase
          .from('workspace_settings')
          .select('ui_config')
          .eq('user_id', userId)
          .maybeSingle();

        if (cancelled) return;
        if (fetchError) throw fetchError;

        const remoteState = sanitizeRemoteMapState(data?.ui_config?.map_state);
        if (remoteState) {
          setFavorites(remoteState.favorites);
          if (remoteState.lastLocation) {
            setSelectedPlace(remoteState.lastLocation);
          }
          saveLocalMapState(remoteState);
        }
        setSyncMode('supabase');
      } catch {
        if (!cancelled) setSyncMode('local');
      }
    }

    loadRemote();

    const onCloudSynced = (e) => {
      const userId = e?.detail?.userId || null;
      userIdRef.current = userId;
      const remoteState = sanitizeRemoteMapState(e?.detail?.mapState);
      if (remoteState) {
        setFavorites(remoteState.favorites);
        if (remoteState.lastLocation) {
          setSelectedPlace(remoteState.lastLocation);
        }
        saveLocalMapState(remoteState, userId);
      }
      setSyncMode(userId ? 'supabase' : 'local');
    };

    const onAuthChanged = (e) => {
      const userId = e?.detail?.userId || null;
      userIdRef.current = userId;
      if (!userId) {
        // При выходе возвращаем гостевые сохранённые точки (кэш аккаунта не утекает)
        const guest = loadLocalMapState(null);
        setFavorites(guest.favorites);
        setSelectedPlace(
          guest.lastLocation || {
            lat: DEFAULT_CENTER.lat,
            lon: DEFAULT_CENTER.lon,
            label: DEFAULT_CENTER.label,
            address: DEFAULT_CENTER.label,
            isDefault: true,
          },
        );
        setSyncMode('local');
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

  const persistMapState = useCallback(async (nextFavorites, nextLastLocation) => {
    const payload = {
      favorites: nextFavorites,
      lastLocation: nextLastLocation && !nextLastLocation.isDefault ? nextLastLocation : null,
    };
    const activeUserId = userIdRef.current;
    saveLocalMapState(payload, activeUserId);

    // Сообщаем App.jsx о новом map_state, чтобы при ресайзе/пресетах он не перезатёрся
    window.dispatchEvent(
      new CustomEvent('nexus:map-state-saved', { detail: payload }),
    );

    // Никогда не перезаписываем облачную строку до завершения первичной загрузки облака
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
        map_state: payload,
      };

      const { error: updateError } = await supabase
        .from('workspace_settings')
        .update({
          ui_config: mergedUiConfig,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', activeUserId);

      if (updateError) throw updateError;
      setSyncMode('supabase');
    } catch {
      setSyncMode('local');
    }
  }, []);

  // Инициализация Leaflet-карты
  useEffect(() => {
    const el = mapElRef.current;
    if (!el || mapInstanceRef.current) return undefined;

    const initialPlace = initialLocal.lastLocation || DEFAULT_CENTER;
    const initialZoom = initialLocal.lastLocation ? 15 : 12;

    const map = L.map(el, {
      center: [initialPlace.lat, initialPlace.lon],
      zoom: initialZoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([initialPlace.lat, initialPlace.lon], {
      icon: createPinIcon(isMapDark),
    }).addTo(map);

    mapInstanceRef.current = map;
    markerRef.current = marker;

    // Небольшой invalidateSize после первого рендера контейнера
    const rafId = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });

    return () => {
      cancelAnimationFrame(rafId);
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // При смене глобальной темы День/Ночь обновляем только иконку маркера и invalidateSize
  // (тайлы OpenStreetMap не пересоздаются — тёмный вид переключается только CSS-фильтром)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (markerRef.current) {
      markerRef.current.setIcon(createPinIcon(isMapDark));
    }
    if (!map) return undefined;
    const rafId = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });
    return () => cancelAnimationFrame(rafId);
  }, [isMapDark]);

  // Перелёт камеры и обновление маркера при выборе точки
  useEffect(() => {
    const map = mapInstanceRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !selectedPlace) return;

    const latlng = [selectedPlace.lat, selectedPlace.lon];
    marker.setLatLng(latlng);

    const targetZoom = selectedPlace.isDefault ? 12 : Math.max(map.getZoom(), 14);
    map.flyTo(latlng, selectedPlace.isDefault ? 12 : targetZoom, {
      duration: 0.9,
      easeLinearity: 0.25,
    });
  }, [selectedPlace]);

  // ResizeObserver для контейнера карты и корневого блока (без серых полос при ресайзе сетки)
  useEffect(() => {
    const mapEl = mapElRef.current;
    const rootEl = rootRef.current;
    if (typeof ResizeObserver === 'undefined') return undefined;

    let rafId = null;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === rootEl) {
          const w = entry.contentRect?.width;
          if (typeof w === 'number' && w > 0) setContainerWidth(Math.round(w));
        }
        if (entry.target === mapEl && mapInstanceRef.current) {
          if (rafId) cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(() => {
            mapInstanceRef.current?.invalidateSize({ animate: false });
          });
        }
      }
    });

    if (mapEl) observer.observe(mapEl);
    if (rootEl) observer.observe(rootEl);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  // Закрытие выпадающего списка при клике снаружи
  useEffect(() => {
    if (!dropdownOpen) return undefined;
    const onOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [dropdownOpen]);

  // Очистка таймеров и активных запросов при размонтировании
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      searchAbortRef.current?.abort();
      reverseAbortRef.current?.abort();
    };
  }, []);

  const fetchReverseGeocode = useCallback(
    async (lat, lon) => {
      reverseAbortRef.current?.abort();
      const controller = new AbortController();
      reverseAbortRef.current = controller;
      setReverseLoading(true);

      try {
        const url = `${NOMINATIM_BASE}/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&accept-language=ru`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const displayName = data?.display_name;
        if (!displayName) return;

        const nextPlace = {
          lat,
          lon,
          label: shortLabelFromDisplayName(displayName),
          address: displayName,
        };
        setSelectedPlace((prev) =>
          prev && coordsMatch(prev, nextPlace) ? nextPlace : prev,
        );
        persistMapState(favoritesRef.current, nextPlace);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          // Оставляем координаты без ошибки пользователю, если обратный геокодинг недоступен
        }
      } finally {
        if (reverseAbortRef.current === controller) {
          setReverseLoading(false);
        }
      }
    },
    [persistMapState],
  );

  const selectPlace = useCallback(
    (place, { shouldReverse = false, fillInput = true } = {}) => {
      const normalized = {
        lat: Number(place.lat),
        lon: Number(place.lon),
        label: place.label || shortLabelFromDisplayName(place.address) || formatCoords(place.lat, place.lon),
        address: place.address || place.label || formatCoords(place.lat, place.lon),
      };
      setSelectedPlace(normalized);
      setDropdownOpen(false);
      setError('');
      setEmptyState(false);

      if (fillInput) {
        skipNextDebounceRef.current = true;
        setQuery(normalized.label);
      }

      persistMapState(favorites, normalized);
      if (shouldReverse) {
        fetchReverseGeocode(normalized.lat, normalized.lon);
      }
    },
    [favorites, persistMapState, fetchReverseGeocode],
  );

  const runAddressSearch = useCallback(async (rawQuery) => {
    const trimmed = String(rawQuery || '').trim();
    if (!trimmed) {
      setResults([]);
      setDropdownOpen(false);
      setEmptyState(false);
      setError('');
      return;
    }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setLoading(true);
    setError('');
    setEmptyState(false);

    try {
      const url = `${NOMINATIM_BASE}/search?format=json&limit=5&accept-language=ru&q=${encodeURIComponent(trimmed)}`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        throw new Error(`Ошибка сервера (${res.status})`);
      }
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];

      setResults(
        list.map((item) => ({
          id: String(item.place_id || `${item.lat}-${item.lon}`),
          lat: Number(item.lat),
          lon: Number(item.lon),
          label: shortLabelFromDisplayName(item.display_name),
          address: item.display_name,
        })),
      );
      setEmptyState(list.length === 0);
      setDropdownOpen(true);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setResults([]);
      setDropdownOpen(false);
      setError('Не удалось выполнить поиск. Проверьте соединение с сетью.');
    } finally {
      if (searchAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  // Debounce 450 мс при вводе адреса (координаты и короткие строки не дёргают Nominatim)
  useEffect(() => {
    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false;
      return undefined;
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 3 || parseCoordinates(trimmed)) {
      return undefined;
    }

    debounceTimerRef.current = setTimeout(() => {
      runAddressSearch(trimmed);
    }, 450);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [query, runAddressSearch]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    const trimmed = query.trim();
    if (!trimmed) return;

    const coords = parseCoordinates(trimmed);
    if (coords) {
      searchAbortRef.current?.abort();
      setResults([]);
      setDropdownOpen(false);
      selectPlace(
        {
          lat: coords.lat,
          lon: coords.lon,
          label: formatCoords(coords.lat, coords.lon),
          address: `Координаты: ${formatCoords(coords.lat, coords.lon)}`,
        },
        { shouldReverse: true, fillInput: false },
      );
      return;
    }

    runAddressSearch(trimmed);
  };

  const handleCopyCoords = async () => {
    if (!selectedPlace) return;
    const text = formatCoords(selectedPlace.lat, selectedPlace.lon);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 1500);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  const isSelectedSaved = useMemo(
    () =>
      Boolean(
        selectedPlace &&
          !selectedPlace.isDefault &&
          favorites.some((fav) => coordsMatch(fav, selectedPlace)),
      ),
    [favorites, selectedPlace],
  );

  const handleToggleFavorite = () => {
    if (!selectedPlace || selectedPlace.isDefault) return;

    let nextFavorites;
    if (isSelectedSaved) {
      nextFavorites = favorites.filter((fav) => !coordsMatch(fav, selectedPlace));
    } else {
      const entry = {
        id: createFavId(),
        lat: selectedPlace.lat,
        lon: selectedPlace.lon,
        label: selectedPlace.label || formatCoords(selectedPlace.lat, selectedPlace.lon),
        address: selectedPlace.address || selectedPlace.label,
      };
      nextFavorites = [entry, ...favorites];
    }

    setFavorites(nextFavorites);
    persistMapState(nextFavorites, selectedPlace);
  };

  const handleDeleteFavorite = (favId) => {
    const nextFavorites = favorites.filter((fav) => fav.id !== favId);
    setFavorites(nextFavorites);
    persistMapState(nextFavorites, selectedPlace);
  };

  const yandexUrl = selectedPlace
    ? `https://yandex.ru/maps/?pt=${selectedPlace.lon},${selectedPlace.lat}&z=15&l=map&rtext=~${selectedPlace.lat},${selectedPlace.lon}`
    : '#';
  const googleUrl = selectedPlace
    ? `https://www.google.com/maps/dir/?api=1&destination=${selectedPlace.lat},${selectedPlace.lon}`
    : '#';

  const isConnected = syncMode === 'supabase';

  return (
    <div ref={rootRef} className="flex h-full min-h-0 flex-col gap-2.5">
      {/* Шапка виджета */}
      <div className="flex items-start justify-between gap-2 shrink-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-teal-500 text-white shadow-lg shadow-sky-900/25">
            <MapIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="truncate text-base font-semibold text-white">
                Карты и поиск
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${
                  isConnected
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/12 bg-white/[0.06] text-slate-300'
                }`}
              >
                {isConnected ? (
                  <>
                    <Database className="h-2.5 w-2.5" />
                    Supabase
                  </>
                ) : (
                  <>
                    <HardDrive className="h-2.5 w-2.5" />
                    localStorage
                  </>
                )}
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              Адрес или координаты · маршруты в 1 клик
            </p>
          </div>
        </div>
      </div>

      {/* Поисковая строка с выпадающим списком вариантов */}
      <div ref={searchWrapRef} className="relative z-[500] shrink-0">
        <form onSubmit={handleSubmit} className="flex gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) {
                  setResults([]);
                  setDropdownOpen(false);
                  setEmptyState(false);
                  setError('');
                }
              }}
              onFocus={() => {
                if (results.length > 0 || emptyState) setDropdownOpen(true);
              }}
              placeholder="Адрес или координаты (41.311, 69.240)"
              className="w-full rounded-xl border border-white/12 bg-black/30 py-2 pl-8 pr-7 text-xs text-white placeholder-slate-400 outline-none transition focus:border-sky-400/70"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setDropdownOpen(false);
                  setEmptyState(false);
                  setError('');
                }}
                aria-label="Очистить поиск"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-sky-500 active:scale-95 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <span>Найти</span>
            )}
          </button>
        </form>

        {/* Выпадающий список найденных вариантов (до 5) */}
        {dropdownOpen && (results.length > 0 || emptyState) && (
          <div className="nexus-scroll absolute left-0 right-0 top-[calc(100%+6px)] z-[600] max-h-56 overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/92 p-1.5 shadow-2xl backdrop-blur-xl">
            {emptyState && results.length === 0 ? (
              <div className="px-3 py-2.5 text-center text-xs text-slate-400">
                Ничего не найдено. Попробуйте уточнить адрес или ввести координаты.
              </div>
            ) : (
              results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPlace(item)}
                  className="flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left transition hover:bg-sky-500/18"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-white">
                      {item.label}
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
                      {item.address}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-slate-500">
                    {item.lat.toFixed(3)}, {item.lon.toFixed(3)}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {/* Интерактивная карта Leaflet */}
      <div className="relative min-h-[168px] flex-1 overflow-hidden rounded-2xl border border-white/12 bg-black/25">
        <div
          ref={mapElRef}
          className={`nexus-leaflet-container h-full w-full ${
            isMapDark ? 'nexus-map-dark map-dark' : 'nexus-map-light'
          }`}
        />
      </div>

      {/* Карточка выбранного пункта */}
      {selectedPlace && (
        <div className="shrink-0 rounded-2xl border border-white/10 bg-white/[0.05] p-2.5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                <span className="truncate text-xs font-semibold text-white">
                  {selectedPlace.label}
                </span>
                {reverseLoading && (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin text-sky-300" />
                )}
              </div>
              {selectedPlace.address && selectedPlace.address !== selectedPlace.label && (
                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                  {selectedPlace.address}
                </p>
              )}
            </div>

            {!selectedPlace.isDefault && (
              <button
                type="button"
                onClick={handleToggleFavorite}
                title={isSelectedSaved ? 'Убрать из избранного' : 'Сохранить в избранное'}
                className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-medium transition ${
                  isSelectedSaved
                    ? 'border-amber-400/40 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'border-white/12 bg-white/[0.06] text-slate-200 hover:border-amber-300/40 hover:text-amber-200'
                }`}
              >
                {isSelectedSaved ? (
                  <BookmarkCheck className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
                {!isCompact && (
                  <span>{isSelectedSaved ? 'В избранном' : 'В избранное'}</span>
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleCopyCoords}
              title="Копировать координаты"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/25 px-2 py-1 font-mono text-[11px] text-slate-200 transition hover:border-sky-300/40 hover:text-sky-200"
            >
              <span>{formatCoords(selectedPlace.lat, selectedPlace.lon)}</span>
              {copiedCoords ? (
                <Check className="h-3 w-3 text-emerald-400" />
              ) : (
                <Copy className="h-3 w-3 opacity-70" />
              )}
            </button>

            <div className="flex items-center gap-1.5">
              <a
                href={yandexUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/25"
              >
                <Navigation className="h-3 w-3" />
                Яндекс Карты
                <ExternalLink className="h-2.5 w-2.5 opacity-70" />
              </a>
              <a
                href={googleUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/25 bg-sky-500/15 px-2 py-1 text-[11px] font-medium text-sky-200 transition hover:bg-sky-500/25"
              >
                <Navigation className="h-3 w-3" />
                Google Maps
                <ExternalLink className="h-2.5 w-2.5 opacity-70" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Компактный список избранных точек */}
      {favorites.length > 0 && (
        <div className="shrink-0 space-y-1">
          <div className="flex items-center justify-between px-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Избранное ({favorites.length})</span>
          </div>
          <div className="nexus-scroll flex max-h-20 flex-wrap gap-1.5 overflow-y-auto pr-0.5">
            {favorites.map((fav) => {
              const active = selectedPlace && coordsMatch(fav, selectedPlace);
              return (
                <div
                  key={fav.id}
                  className={`inline-flex max-w-full items-center gap-1 rounded-xl border px-2 py-1 text-[11px] transition ${
                    active
                      ? 'border-sky-300/45 bg-sky-500/22 text-white'
                      : 'border-white/10 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectPlace(fav)}
                    className="flex min-w-0 items-center gap-1 text-left"
                  >
                    <Bookmark className="h-3 w-3 shrink-0 text-amber-300" />
                    <span className="max-w-[140px] truncate">{fav.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFavorite(fav.id)}
                    aria-label={`Удалить ${fav.label}`}
                    className="ml-0.5 shrink-0 text-slate-500 transition hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
