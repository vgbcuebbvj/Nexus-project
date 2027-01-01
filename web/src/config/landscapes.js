const localBackgroundModules = import.meta.glob(
  '../assets/backgrounds/*.{jpg,jpeg,webp,png}',
  { eager: true, import: 'default' },
);

function getLocalBackground(filename) {
  const key = `../assets/backgrounds/${filename}`;
  return localBackgroundModules[key] || null;
}

export function getNewYearBackground(landscapeId, timeMode) {
  const safeMode = timeMode === 'day' ? 'day' : 'night';
  const nyImage = getLocalBackground(`${landscapeId}-${safeMode}-ny.jpg`);
  const baseImage = getLocalBackground(`${landscapeId}-${safeMode}.jpg`);
  return {
    image: nyImage || baseImage || null,
    isSyncedNy: Boolean(nyImage),
  };
}

export const TIME_MODES = [
  { id: 'day', label: 'День' },
  { id: 'night', label: 'Ночь' },
];

export const SETTINGS_STORAGE_KEY = 'nexus_workspace_settings_v2';

export const DEFAULT_NEXUS_SETTINGS = {
  landscapeId: 'mountains',
  timeMode: 'night', // day | night
  brightness: 100, // 45..125 (%)
  dimming: 18, // 0..75 (%)
  cardOpacity: 54, // 25..92 (%)
};

/**
 * 3 спокойные темы × 2 состояния (day / night) = 6 вариантов.
 * Локальные файлы из web/src/assets/backgrounds/ подхватываются автоматически.
 * Если файла нет — отображается мягкий градиент в той же гамме.
 */
export const LANDSCAPES = [
  {
    id: 'mountains',
    name: 'Горы',
    subtitle: 'Альпийский воздух и тишина вершин',
    variants: {
      day: {
        file: 'mountains-day.jpg',
        image: getLocalBackground('mountains-day.jpg'),
        base: '#2b4f68',
        fallback:
          'radial-gradient(ellipse 85% 50% at 72% 14%, rgba(241, 245, 249, 0.52) 0%, transparent 56%), radial-gradient(ellipse 90% 45% at 22% 92%, rgba(125, 211, 252, 0.34) 0%, transparent 62%), linear-gradient(180deg, #4b7999 0%, #6f98b3 38%, #3c5f78 70%, #1d3547 100%)',
        swatch: 'linear-gradient(135deg, #6f98b3 0%, #3c5f78 55%, #1d3547 100%)',
        mist: 'linear-gradient(180deg, rgba(226, 238, 247, 0.14) 0%, rgba(186, 214, 232, 0.08) 45%, rgba(15, 28, 42, 0.28) 100%)',
      },
      night: {
        file: 'mountains-night.jpg',
        image: getLocalBackground('mountains-night.jpg'),
        base: '#08111c',
        fallback:
          'radial-gradient(ellipse 70% 42% at 74% 16%, rgba(186, 230, 253, 0.22) 0%, transparent 56%), radial-gradient(ellipse 85% 48% at 20% 94%, rgba(56, 189, 248, 0.16) 0%, transparent 62%), linear-gradient(180deg, #060e19 0%, #102438 46%, #0b1929 76%, #050b13 100%)',
        swatch: 'linear-gradient(135deg, #060e19 0%, #15314d 55%, #050b13 100%)',
        mist: 'linear-gradient(180deg, rgba(148, 197, 233, 0.06) 0%, rgba(10, 22, 36, 0.14) 48%, rgba(4, 9, 16, 0.34) 100%)',
      },
    },
  },
  {
    id: 'lake',
    name: 'Озеро',
    subtitle: 'Спокойная гладь воды и мягкий горизонт',
    variants: {
      day: {
        file: 'lake-day.jpg',
        image: getLocalBackground('lake-day.jpg'),
        base: '#205062',
        fallback:
          'radial-gradient(ellipse 80% 48% at 50% 18%, rgba(254, 249, 225, 0.44) 0%, transparent 55%), radial-gradient(ellipse 90% 46% at 35% 92%, rgba(94, 234, 212, 0.3) 0%, transparent 60%), linear-gradient(180deg, #3f849c 0%, #5ca3ad 42%, #296a7a 72%, #133c48 100%)',
        swatch: 'linear-gradient(135deg, #5ca3ad 0%, #296a7a 55%, #133c48 100%)',
        mist: 'linear-gradient(180deg, rgba(224, 242, 244, 0.14) 0%, rgba(153, 214, 218, 0.08) 46%, rgba(11, 31, 39, 0.28) 100%)',
      },
      night: {
        file: 'lake-night.jpg',
        image: getLocalBackground('lake-night.jpg'),
        base: '#06121a',
        fallback:
          'radial-gradient(ellipse 65% 40% at 64% 18%, rgba(153, 246, 228, 0.18) 0%, transparent 56%), radial-gradient(ellipse 90% 46% at 28% 92%, rgba(14, 116, 144, 0.24) 0%, transparent 60%), linear-gradient(180deg, #050f18 0%, #0d2b38 48%, #081e28 78%, #040d13 100%)',
        swatch: 'linear-gradient(135deg, #050f18 0%, #103b4a 55%, #040d13 100%)',
        mist: 'linear-gradient(180deg, rgba(125, 211, 220, 0.05) 0%, rgba(7, 25, 34, 0.14) 48%, rgba(3, 10, 15, 0.34) 100%)',
      },
    },
  },
  {
    id: 'jungle',
    name: 'Джунгли',
    subtitle: 'Глубокая зелень и влажная дымка листвы',
    variants: {
      day: {
        file: 'jungle-day.jpg',
        image: getLocalBackground('jungle-day.jpg'),
        base: '#1f4236',
        fallback:
          'radial-gradient(ellipse 78% 48% at 28% 14%, rgba(236, 253, 245, 0.42) 0%, transparent 54%), radial-gradient(ellipse 88% 46% at 78% 88%, rgba(74, 222, 128, 0.24) 0%, transparent 60%), linear-gradient(180deg, #3c7560 0%, #2b5e4a 42%, #1d4536 72%, #102920 100%)',
        swatch: 'linear-gradient(135deg, #4b8a70 0%, #235340 55%, #102920 100%)',
        mist: 'linear-gradient(180deg, rgba(220, 245, 232, 0.12) 0%, rgba(167, 214, 192, 0.07) 46%, rgba(10, 26, 20, 0.28) 100%)',
      },
      night: {
        file: 'jungle-night.jpg',
        image: getLocalBackground('jungle-night.jpg'),
        base: '#06120e',
        fallback:
          'radial-gradient(ellipse 64% 42% at 32% 18%, rgba(110, 231, 183, 0.16) 0%, transparent 56%), radial-gradient(ellipse 88% 46% at 74% 92%, rgba(6, 95, 70, 0.3) 0%, transparent 62%), linear-gradient(180deg, #06120f 0%, #0d2921 48%, #081c16 78%, #040d0a 100%)',
        swatch: 'linear-gradient(135deg, #06120f 0%, #113b2f 55%, #040d0a 100%)',
        mist: 'linear-gradient(180deg, rgba(110, 200, 165, 0.05) 0%, rgba(7, 24, 19, 0.14) 48%, rgba(3, 10, 8, 0.36) 100%)',
      },
    },
  },
];

export function loadNexusSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NEXUS_SETTINGS };
    const parsed = JSON.parse(raw);

    const landscapeId = LANDSCAPES.some((l) => l.id === parsed.landscapeId)
      ? parsed.landscapeId
      : DEFAULT_NEXUS_SETTINGS.landscapeId;

    const timeMode =
      parsed.timeMode === 'day' || parsed.timeMode === 'night'
        ? parsed.timeMode
        : DEFAULT_NEXUS_SETTINGS.timeMode;

    const brightness =
      typeof parsed.brightness === 'number'
        ? Math.min(125, Math.max(45, parsed.brightness))
        : DEFAULT_NEXUS_SETTINGS.brightness;

    const dimming =
      typeof parsed.dimming === 'number'
        ? Math.min(75, Math.max(0, parsed.dimming))
        : DEFAULT_NEXUS_SETTINGS.dimming;

    const cardOpacity =
      typeof parsed.cardOpacity === 'number'
        ? Math.min(92, Math.max(25, parsed.cardOpacity))
        : DEFAULT_NEXUS_SETTINGS.cardOpacity;

    return { landscapeId, timeMode, brightness, dimming, cardOpacity };
  } catch {
    return { ...DEFAULT_NEXUS_SETTINGS };
  }
}

export function saveNexusSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
