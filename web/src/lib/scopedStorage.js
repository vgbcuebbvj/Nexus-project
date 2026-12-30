// Единый модуль изоляции гостевого localStorage и пользовательского кэша по user_id.
// Это гарантирует, что данные одного аккаунта никогда не попадут в другой аккаунт
// или в гостевой режим после выхода.

export const STORAGE_KEYS = {
  selectedApps: 'dashboard_hub_selected_apps',
  notes: 'dashboard_hub_notes',
  widgetOrder: 'nexus_widget_order_v1',
  widgetLayouts: 'nexus_widget_layouts_v1',
  customPresets: 'nexus_custom_presets_v1',
  mapState: 'nexus_map_widget_v1',
  ambientState: 'nexus_ambient_state_v1',
};

const MIGRATION_PREFIX = 'nexus_migrated_user_v1:';

export function getScopedKey(baseKey, userId = null) {
  return userId ? `${baseKey}::user:${userId}` : baseKey;
}

export function readScopedJson(baseKey, userId = null) {
  try {
    const raw = localStorage.getItem(getScopedKey(baseKey, userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeScopedJson(baseKey, value, userId = null) {
  try {
    localStorage.setItem(getScopedKey(baseKey, userId), JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasUserMigrated(userId) {
  if (!userId) return false;
  try {
    return localStorage.getItem(`${MIGRATION_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function markUserMigrated(userId) {
  if (!userId) return;
  try {
    localStorage.setItem(`${MIGRATION_PREFIX}${userId}`, '1');
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Очищает локальный кэш конкретного пользователя (например, при signOut),
 * не затрагивая гостевые ключи и флаг миграции по user_id.
 */
export function clearUserScopedCache(userId) {
  if (!userId) return;
  try {
    for (const baseKey of Object.values(STORAGE_KEYS)) {
      localStorage.removeItem(getScopedKey(baseKey, userId));
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Снимает флаг готовности облака для текущего пользователя.
 */
export function setCloudReadyUser(userId) {
  if (typeof window === 'undefined') return;
  window.__nexusCloudReadyForUser = userId || null;
}

export function isCloudReadyForUser(userId) {
  if (typeof window === 'undefined' || !userId) return false;
  return window.__nexusCloudReadyForUser === userId;
}
