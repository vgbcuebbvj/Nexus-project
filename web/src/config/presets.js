export const CUSTOM_PRESETS_STORAGE_KEY = 'nexus_custom_presets_v1';
export const PRESETS_ENABLED_STORAGE_KEY = 'nexus_presets_enabled_v1';
export const WIDGET_ORDER_STORAGE_KEY = 'nexus_widget_order_v1';
export const WIDGET_LAYOUTS_STORAGE_KEY = 'nexus_widget_layouts_v1';

export function loadPresetsEnabled() {
  try {
    return localStorage.getItem(PRESETS_ENABLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function savePresetsEnabled(enabled) {
  try {
    localStorage.setItem(PRESETS_ENABLED_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

export const MIN_COL_SPAN = 1;
export const MAX_COL_SPAN = 6;
export const MIN_ROW_SPAN = 2;
export const MAX_ROW_SPAN = 8;

export function clampSpan(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function loadWidgetOrder() {
  try {
    const raw = localStorage.getItem(WIDGET_ORDER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveWidgetOrder(order) {
  try {
    localStorage.setItem(WIDGET_ORDER_STORAGE_KEY, JSON.stringify(order));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadWidgetLayouts() {
  try {
    const raw = localStorage.getItem(WIDGET_LAYOUTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return sanitizeLayoutsMap(parsed);
  } catch {
    return {};
  }
}

export function saveWidgetLayouts(layoutsMap) {
  try {
    localStorage.setItem(WIDGET_LAYOUTS_STORAGE_KEY, JSON.stringify(layoutsMap));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Приводит layouts из массива [{ widgetId, colSpan, rowSpan, order }] или объекта
 * к безопасному словарю { [widgetId]: { colSpan, rowSpan } }.
 */
export function sanitizeLayoutsMap(raw) {
  const result = {};
  if (!raw || typeof raw !== 'object') return result;

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item.widgetId !== 'string') continue;
      result[item.widgetId] = {
        colSpan: clampSpan(item.colSpan, MIN_COL_SPAN, MAX_COL_SPAN, 3),
        rowSpan: clampSpan(item.rowSpan, MIN_ROW_SPAN, MAX_ROW_SPAN, 3),
      };
    }
    return result;
  }

  for (const [id, val] of Object.entries(raw)) {
    if (!val || typeof val !== 'object') continue;
    result[id] = {
      colSpan: clampSpan(val.colSpan, MIN_COL_SPAN, MAX_COL_SPAN, 3),
      rowSpan: clampSpan(val.rowSpan, MIN_ROW_SPAN, MAX_ROW_SPAN, 3),
    };
  }
  return result;
}

/**
 * Сериализует текущие настройки сетки в формат массива для Supabase ui_config.layouts.
 */
export function serializeLayouts(orderIds, layoutsMap, getDefaultLayout) {
  return orderIds.map((widgetId, order) => {
    const fallback = getDefaultLayout(widgetId);
    const saved = layoutsMap[widgetId];
    return {
      widgetId,
      colSpan: clampSpan(saved?.colSpan, MIN_COL_SPAN, MAX_COL_SPAN, fallback.colSpan),
      rowSpan: clampSpan(saved?.rowSpan, MIN_ROW_SPAN, MAX_ROW_SPAN, fallback.rowSpan),
      order,
    };
  });
}

export function loadCustomPresets() {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets) {
  try {
    localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors
  }
}

export function filterValidPresetApps(appIds, validIdsSet) {
  return (Array.isArray(appIds) ? appIds : []).filter((id) => validIdsSet.has(id));
}
