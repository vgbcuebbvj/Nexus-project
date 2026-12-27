import { isSupabaseConfigured, supabase } from '../lib/supabase';

const YANDEX_ALLOWED_HOSTS = new Set([
  'music.yandex.ru',
  'music.yandex.uz',
  'music.yandex.kz',
]);

const SPOTIFY_EMBED_TYPES = new Set([
  'playlist',
  'album',
  'track',
  'episode',
  'show',
]);

const STORAGE_KEYS = {
  yandex: 'nexus_playlists_yandex_v1',
  spotify: 'nexus_playlists_spotify_v1',
};

let playlistSeq = 0;

export function createPlaylistId(prefix) {
  playlistSeq += 1;
  return `${prefix}-${playlistSeq}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Безопасное извлечение атрибутов из <iframe> через DOMParser
 * (НИКОГДА не вставляет сырой HTML в DOM).
 */
export function parseIframeAttributes(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { src: '', parsedHeight: null, parsedWidth: null, title: '' };
  }

  if (/<iframe\b/i.test(trimmed)) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(trimmed, 'text/html');
      const iframe = doc.querySelector('iframe');
      if (iframe) {
        const src = (iframe.getAttribute('src') || '').trim();
        const heightAttr = iframe.getAttribute('height');
        const widthAttr = iframe.getAttribute('width');
        const title = (iframe.getAttribute('title') || '').trim();

        const parsedHeight =
          heightAttr && /^\d+(\.\d+)?$/.test(heightAttr.trim())
            ? Math.round(Number(heightAttr.trim()))
            : null;
        const parsedWidth =
          widthAttr && /^\d+(\.\d+)?$/.test(widthAttr.trim())
            ? Math.round(Number(widthAttr.trim()))
            : null;

        return { src, parsedHeight, parsedWidth, title };
      }
    } catch {
      // Fallback к аккуратной регулярке ниже
    }

    const srcMatch = trimmed.match(/src\s*=\s*["']([^"']+)["']/i);
    const heightMatch = trimmed.match(/height\s*=\s*["']?(\d+)/i);
    const widthMatch = trimmed.match(/width\s*=\s*["']?(\d+)/i);
    const titleMatch = trimmed.match(/title\s*=\s*["']([^"']+)["']/i);

    return {
      src: srcMatch ? srcMatch[1].trim() : '',
      parsedHeight: heightMatch ? Number(heightMatch[1]) : null,
      parsedWidth: widthMatch ? Number(widthMatch[1]) : null,
      title: titleMatch ? titleMatch[1].trim() : '',
    };
  }

  return { src: trimmed, parsedHeight: null, parsedWidth: null, title: '' };
}

function detectYandexType(pathname) {
  const lower = pathname.toLowerCase();
  if (lower.includes('/track/')) return 'track';
  if (lower.includes('/album/')) return 'album';
  return 'playlist';
}

export function validateAndNormalizeYandex(rawInput) {
  const { src, parsedHeight, parsedWidth, title } = parseIframeAttributes(rawInput);
  if (!src) {
    throw new Error('Вставьте HTML-код <iframe> или ссылку embed из Яндекс Музыки.');
  }

  let url;
  try {
    url = new URL(src);
  } catch {
    throw new Error('Не удалось распознать ссылку внутри атрибута src.');
  }

  if (url.protocol !== 'https:') {
    throw new Error('Разрешены только безопасные ссылки https://.');
  }

  const host = url.hostname.toLowerCase();
  if (!YANDEX_ALLOWED_HOSTS.has(host)) {
    throw new Error(
      'Домен должен быть music.yandex.ru, music.yandex.uz или music.yandex.kz.',
    );
  }

  if (!url.pathname.startsWith('/iframe/')) {
    throw new Error(
      'Путь должен начинаться с /iframe/. Скопируйте HTML-код через «Поделиться» → «HTML-код».',
    );
  }

  const type = detectYandexType(url.pathname + url.hash);
  const defaultTitle =
    title ||
    (type === 'track'
      ? 'Трек · Яндекс Музыка'
      : type === 'album'
        ? 'Альбом · Яндекс Музыка'
        : 'Плейлист · Яндекс Музыка');

  return {
    embedUrl: url.toString(),
    type,
    parsedHeight,
    parsedWidth,
    defaultTitle,
  };
}

export function validateAndNormalizeSpotify(rawInput) {
  const { src, parsedHeight, parsedWidth, title } = parseIframeAttributes(rawInput);
  if (!src) {
    throw new Error('Вставьте <iframe> или обычную ссылку open.spotify.com.');
  }

  let url;
  try {
    url = new URL(src);
  } catch {
    throw new Error('Не удалось распознать ссылку Spotify.');
  }

  if (url.protocol !== 'https:') {
    throw new Error('Разрешены только безопасные ссылки https://.');
  }

  if (url.hostname.toLowerCase() !== 'open.spotify.com') {
    throw new Error('Домен должен быть open.spotify.com.');
  }

  let normalizedPath = url.pathname;
  let type = 'playlist';

  // Автоконвертация обычной ссылки (https://open.spotify.com/{type}/{id}) в /embed/...
  if (!normalizedPath.startsWith('/embed/')) {
    const cleanPath = normalizedPath.replace(/^\/intl-[a-z-]+\//i, '/');
    const match = cleanPath.match(/^\/(playlist|album|track|episode|show)\/([A-Za-z0-9]+)/i);
    if (!match || !SPOTIFY_EMBED_TYPES.has(match[1].toLowerCase())) {
      throw new Error(
        'Ссылка должна вести на плейлист, альбом или трек Spotify (/playlist/, /album/, /track/) либо на /embed/.',
      );
    }
    type = match[1].toLowerCase();
    const id = match[2];
    const embedUrl = new URL(`https://open.spotify.com/embed/${type}/${id}`);
    embedUrl.searchParams.set('utm_source', 'generator');
    embedUrl.searchParams.set('theme', '0');

    return {
      embedUrl: embedUrl.toString(),
      type,
      parsedHeight,
      parsedWidth,
      defaultTitle:
        title ||
        (type === 'track'
          ? 'Трек · Spotify'
          : type === 'album'
            ? 'Альбом · Spotify'
            : 'Плейлист · Spotify'),
    };
  }

  const embedMatch = normalizedPath.match(/^\/embed\/(playlist|album|track|episode|show)/i);
  if (embedMatch) {
    type = embedMatch[1].toLowerCase();
  }

  if (!url.searchParams.has('utm_source')) {
    url.searchParams.set('utm_source', 'generator');
  }
  url.searchParams.set('theme', '0');

  return {
    embedUrl: url.toString(),
    type,
    parsedHeight,
    parsedWidth,
    defaultTitle:
      title ||
      (type === 'track'
        ? 'Трек · Spotify'
        : type === 'album'
          ? 'Альбом · Spotify'
          : 'Плейлист · Spotify'),
  };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Автоподбор высоты встроенного плеера по типу контента, переданному height из iframe
 * и реальной ширине контейнера (ResizeObserver).
 */
export function autoFitEmbedSize({
  embedUrl = '',
  parsedHeight = null,
  type = 'playlist',
  containerWidth = 480,
  compactMode = false,
}) {
  const isSpotify = embedUrl.includes('open.spotify.com');
  const isNarrow = containerWidth > 0 && containerWidth < 360;
  const isTrack = type === 'track' || type === 'episode';

  if (isSpotify) {
    if (isTrack) {
      const base = compactMode ? 152 : 152;
      const height = parsedHeight ? clamp(parsedHeight, 152, 232) : base;
      return { height, maxHeight: 240, needsScroll: false };
    }
    const base = compactMode ? 300 : isNarrow ? 312 : 352;
    const height = parsedHeight ? clamp(parsedHeight, 280, 460) : base;
    return {
      height,
      maxHeight: compactMode ? 320 : 400,
      needsScroll: height > (compactMode ? 320 : 400),
    };
  }

  // Яндекс Музыка
  if (isTrack) {
    const base = compactMode ? 168 : 180;
    const height = parsedHeight ? clamp(parsedHeight, 150, 240) : base;
    return { height, maxHeight: 250, needsScroll: false };
  }

  const base = compactMode ? 360 : isNarrow ? 340 : 410;
  const height = parsedHeight ? clamp(parsedHeight, 300, 520) : base;
  return {
    height,
    maxHeight: compactMode ? 380 : 450,
    needsScroll: height > (compactMode ? 380 : 450),
  };
}

export function loadLocalPlaylists(provider) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[provider]);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalPlaylists(provider, items) {
  try {
    localStorage.setItem(STORAGE_KEYS[provider], JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export async function getAuthenticatedUserId() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.user?.id || null;
  } catch {
    return null;
  }
}

export async function fetchSupabasePlaylists(provider) {
  const userId = await getAuthenticatedUserId();
  if (!userId || !supabase) return { mode: 'local', items: null };

  const { data, error } = await supabase
    .from('workspace_playlists')
    .select('id, title, embed_url, content_type, parsed_height, created_at')
    .eq('user_id', userId)
    .eq('provider', provider)
    .order('created_at', { ascending: false });

  if (error) {
    return { mode: 'local', items: null, error: error.message };
  }

  const mapped = (data || []).map((row) => ({
    id: row.id,
    title: row.title,
    embedUrl: row.embed_url,
    type: row.content_type || 'playlist',
    parsedHeight: row.parsed_height ?? null,
    createdAt: row.created_at,
  }));

  return { mode: 'supabase', items: mapped };
}

export async function insertSupabasePlaylist(provider, item) {
  const userId = await getAuthenticatedUserId();
  if (!userId || !supabase) return { synced: false, row: null };

  const { data, error } = await supabase
    .from('workspace_playlists')
    .insert({
      user_id: userId,
      provider,
      title: item.title,
      embed_url: item.embedUrl,
      content_type: item.type,
      parsed_height: item.parsedHeight,
    })
    .select('id, title, embed_url, content_type, parsed_height, created_at')
    .single();

  if (error || !data) return { synced: false, row: null };

  return {
    synced: true,
    row: {
      id: data.id,
      title: data.title,
      embedUrl: data.embed_url,
      type: data.content_type || item.type,
      parsedHeight: data.parsed_height ?? item.parsedHeight,
      createdAt: data.created_at,
    },
  };
}

export async function deleteSupabasePlaylist(provider, id) {
  if (String(id).startsWith('local-')) return false;
  const userId = await getAuthenticatedUserId();
  if (!userId || !supabase) return false;

  const { error } = await supabase
    .from('workspace_playlists')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .eq('provider', provider);

  return !error;
}
