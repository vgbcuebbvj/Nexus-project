export const AMBIENT_STORAGE_KEY = 'nexus_ambient_state_v1';
export const USER_TRACKS_STORAGE_KEY = 'nexus_user_ambient_tracks_v1';

export const DEFAULT_BUILTIN_TRACKS = [
  {
    id: 'builtin-chill-wave',
    title: 'Chill Wave',
    artist: 'Kevin MacLeod · Lo-Fi',
    duration: 240,
    size: 0,
    mimeType: 'audio/mpeg',
    storageType: 'url',
    audioUrl:
      'https://incompetech.com/music/royalty-free/mp3-royaltyfree/Chill%20Wave.mp3',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin-ambiment',
    title: 'Ambiment',
    artist: 'Kevin MacLeod · Ambient',
    duration: 1373,
    size: 0,
    mimeType: 'audio/mpeg',
    storageType: 'url',
    audioUrl:
      'https://incompetech.com/music/royalty-free/mp3-royaltyfree/Ambiment.mp3',
    createdAt: '2026-01-01T00:00:01.000Z',
  },
  {
    id: 'builtin-deliberate-thought',
    title: 'Deliberate Thought',
    artist: 'Kevin MacLeod · Chill',
    duration: 177,
    size: 0,
    mimeType: 'audio/mpeg',
    storageType: 'url',
    audioUrl:
      'https://incompetech.com/music/royalty-free/mp3-royaltyfree/Deliberate%20Thought.mp3',
    createdAt: '2026-01-01T00:00:02.000Z',
  },
  {
    id: 'builtin-evening',
    title: 'Evening',
    artist: 'Kevin MacLeod · Calm',
    duration: 186,
    size: 0,
    mimeType: 'audio/mpeg',
    storageType: 'url',
    audioUrl:
      'https://incompetech.com/music/royalty-free/mp3-royaltyfree/Evening.mp3',
    createdAt: '2026-01-01T00:00:03.000Z',
  },
];

const DB_NAME = 'nexus_ambient_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'audio_files';

function openAmbientDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB недоступен в этом браузере.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Ошибка открытия IndexedDB.'));
  });
}

export async function putTrackBlob(id, blob) {
  const db = await openAmbientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put({
      id,
      blob,
      mimeType: blob.type || 'audio/mpeg',
      savedAt: Date.now(),
    });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Не удалось сохранить аудиофайл в IndexedDB.'));
    };
  });
}

export async function getTrackBlob(id) {
  const db = await openAmbientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => {
      db.close();
      resolve(req.result?.blob || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Не удалось прочитать аудиофайл из IndexedDB.'));
    };
  });
}

export async function deleteTrackBlob(id) {
  const db = await openAmbientDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Не удалось удалить аудиофайл из IndexedDB.'));
    };
  });
}

export function formatDuration(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s <= 0) return '—';
  const mins = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} КБ`;
  return `${(n / (1024 * 1024)).toFixed(1)} МБ`;
}

export function isSupportedAudioFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('audio/')) return true;
  return /\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name || '');
}

export function parseFileMeta(fileName) {
  const base = String(fileName || 'Аудиофайл').replace(/\.[^.]+$/, '').trim();
  const dashIdx = base.indexOf(' - ');
  if (dashIdx > 0 && dashIdx < base.length - 3) {
    return {
      artist: base.slice(0, dashIdx).trim() || 'Локальный трек',
      title: base.slice(dashIdx + 3).trim() || base,
    };
  }
  return {
    title: base || 'Локальный трек',
    artist: 'Мой файл',
  };
}

export function readAudioDuration(objectUrl) {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const done = (val) => {
      audio.removeEventListener('loadedmetadata', onLoad);
      audio.removeEventListener('error', onErr);
      audio.src = '';
      resolve(val);
    };
    const onLoad = () => {
      done(Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0);
    };
    const onErr = () => done(0);
    audio.addEventListener('loadedmetadata', onLoad);
    audio.addEventListener('error', onErr);
    audio.src = objectUrl;
  });
}

export function loadUserTracksMeta() {
  try {
    const raw = localStorage.getItem(USER_TRACKS_STORAGE_KEY);
    // При первом открытии инициализируем 4 встроенных трека по умолчанию
    if (raw === null) {
      saveUserTracksMeta(DEFAULT_BUILTIN_TRACKS);
      return DEFAULT_BUILTIN_TRACKS.map((item) => ({ ...item }));
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string')
      .map((item) => {
        const audioUrl =
          typeof item.audioUrl === 'string' &&
          (item.audioUrl.startsWith('https://') || item.audioUrl.startsWith('http://'))
            ? item.audioUrl
            : '';
        return {
          id: item.id,
          title: String(item.title || 'Без названия'),
          artist: String(item.artist || 'Мой файл'),
          duration: Number.isFinite(Number(item.duration)) ? Number(item.duration) : 0,
          size: Number.isFinite(Number(item.size)) ? Number(item.size) : 0,
          mimeType: String(item.mimeType || 'audio/mpeg'),
          storageType: audioUrl ? 'url' : 'indexeddb',
          ...(audioUrl ? { audioUrl } : {}),
          createdAt: item.createdAt || new Date().toISOString(),
        };
      });
  } catch {
    return DEFAULT_BUILTIN_TRACKS.map((item) => ({ ...item }));
  }
}

export function saveUserTracksMeta(tracks) {
  try {
    const clean = (Array.isArray(tracks) ? tracks : []).map((item) => {
      const audioUrl =
        typeof item.audioUrl === 'string' &&
        (item.audioUrl.startsWith('https://') || item.audioUrl.startsWith('http://'))
          ? item.audioUrl
          : '';
      return {
        id: item.id,
        title: String(item.title || 'Без названия'),
        artist: String(item.artist || 'Мой файл'),
        duration: Number.isFinite(Number(item.duration)) ? Number(item.duration) : 0,
        size: Number.isFinite(Number(item.size)) ? Number(item.size) : 0,
        mimeType: String(item.mimeType || 'audio/mpeg'),
        storageType: audioUrl ? 'url' : 'indexeddb',
        ...(audioUrl ? { audioUrl } : {}),
        createdAt: item.createdAt || new Date().toISOString(),
      };
    });
    localStorage.setItem(USER_TRACKS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalAmbientState() {
  try {
    const raw = localStorage.getItem(AMBIENT_STORAGE_KEY);
    if (!raw) {
      return {
        ambientTrackId: null,
        volume: 0.45,
        autoFade: true,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      ambientTrackId:
        typeof parsed?.ambientTrackId === 'string' ? parsed.ambientTrackId : null,
      volume: Number.isFinite(Number(parsed?.volume))
        ? Math.max(0, Math.min(1, Number(parsed.volume)))
        : 0.45,
      autoFade: typeof parsed?.autoFade === 'boolean' ? parsed.autoFade : true,
    };
  } catch {
    return {
      ambientTrackId: null,
      volume: 0.45,
      autoFade: true,
    };
  }
}

export function saveLocalAmbientState(state) {
  try {
    localStorage.setItem(
      AMBIENT_STORAGE_KEY,
      JSON.stringify({
        ambientTrackId:
          typeof state?.ambientTrackId === 'string' ? state.ambientTrackId : null,
        volume: Number.isFinite(Number(state?.volume))
          ? Math.max(0, Math.min(1, Number(state.volume)))
          : 0.45,
        autoFade: typeof state?.autoFade === 'boolean' ? state.autoFade : true,
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}
