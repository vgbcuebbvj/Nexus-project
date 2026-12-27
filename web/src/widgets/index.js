import {
  ArrowLeftRight,
  Calculator,
  Headphones,
  Link2,
  Map as MapIcon,
  Music2,
  Radio,
  Sparkles,
  Terminal,
  Timer,
} from 'lucide-react';
import AiAssistantWidget from './AiAssistantWidget';
import AmbientMusicWidget from './AmbientMusicWidget';
import CalcWidget from './CalcWidget';
import ConverterWidget from './ConverterWidget';
import MapSearchWidget from './MapSearchWidget';
import QuickLinksWidget from './QuickLinksWidget';
import SnippetsWidget from './SnippetsWidget';
import SpotifyPlaylistWidget from './SpotifyPlaylistWidget';
import TimerWidget from './TimerWidget';
import YandexMusicWidget from './YandexMusicWidget';

export const WIDGET_REGISTRY = {
  ai: AiAssistantWidget,
  timer: TimerWidget,
  calc: CalcWidget,
  links: QuickLinksWidget,
  converter: ConverterWidget,
  snippets: SnippetsWidget,
  yandexMusic: YandexMusicWidget,
  spotify: SpotifyPlaylistWidget,
  ambient: AmbientMusicWidget,
  maps: MapSearchWidget,
};

export const APP_CATALOG = [
  {
    id: 'ai',
    title: 'ИИ-ассистент',
    description: 'Чат на базе Google Gemini с кодом и заметками',
    icon: Sparkles,
    accent: 'from-cyan-500 to-blue-600',
    defaultColSpan: 3,
    defaultRowSpan: 4,
    defaultEnabled: true,
  },
  {
    id: 'timer',
    title: 'Таймер и часы',
    description: 'Обратный отсчёт (1–60м), секундомер и будильник',
    icon: Timer,
    accent: 'from-sky-500 to-cyan-500',
    defaultColSpan: 3,
    defaultRowSpan: 3,
    defaultEnabled: true,
  },
  {
    id: 'yandexMusic',
    title: 'Яндекс Музыка',
    description: 'Безопасный встроенный плеер плейлистов, альбомов и треков',
    icon: Music2,
    accent: 'from-amber-400 to-orange-500',
    defaultColSpan: 3,
    defaultRowSpan: 4,
    defaultEnabled: false,
  },
  {
    id: 'spotify',
    title: 'Spotify',
    description: 'Тёмный встроенный плеер с автоконвертацией ссылок',
    icon: Headphones,
    accent: 'from-emerald-500 to-green-600',
    defaultColSpan: 3,
    defaultRowSpan: 4,
    defaultEnabled: false,
  },
  {
    id: 'ambient',
    title: 'Фоновая музыка',
    description: 'Загрузка своих аудиофайлов (IndexedDB) с автозатуханием',
    icon: Radio,
    accent: 'from-indigo-500 to-sky-500',
    defaultColSpan: 3,
    defaultRowSpan: 4,
    defaultEnabled: false,
  },
  {
    id: 'maps',
    title: 'Карты и поиск',
    description: 'Поиск адресов, координат, избранные точки и маршруты',
    icon: MapIcon,
    accent: 'from-sky-500 to-teal-500',
    defaultColSpan: 3,
    defaultRowSpan: 4,
    defaultEnabled: false,
  },
  {
    id: 'calc',
    title: 'Калькулятор',
    description: 'Базовые арифметические операции и история расчёта',
    icon: Calculator,
    accent: 'from-emerald-500 to-teal-500',
    defaultColSpan: 2,
    defaultRowSpan: 3,
    defaultEnabled: true,
  },
  {
    id: 'links',
    title: 'Быстрые ссылки',
    description: 'Telegram, YouTube, GitHub, ChatGPT, Gemini и Supabase',
    icon: Link2,
    accent: 'from-indigo-500 to-purple-500',
    defaultColSpan: 2,
    defaultRowSpan: 2,
    defaultEnabled: true,
  },
  {
    id: 'converter',
    title: 'Конвертер',
    description: 'Быстрый перевод единиц px/rem и км/м',
    icon: ArrowLeftRight,
    accent: 'from-amber-500 to-orange-500',
    defaultColSpan: 2,
    defaultRowSpan: 2,
    defaultEnabled: true,
  },
  {
    id: 'snippets',
    title: 'Шпаргалка',
    description: 'Частые команды Git, npm и SQL с копированием в один клик',
    icon: Terminal,
    accent: 'from-rose-500 to-pink-500',
    defaultColSpan: 6,
    defaultRowSpan: 3,
    defaultEnabled: true,
  },
];

export function getDefaultWidgetLayout(appId) {
  const meta = APP_CATALOG.find((item) => item.id === appId);
  return {
    colSpan: meta?.defaultColSpan || 3,
    rowSpan: meta?.defaultRowSpan || 3,
  };
}
