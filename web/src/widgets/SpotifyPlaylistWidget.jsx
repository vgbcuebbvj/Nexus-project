import { Headphones } from 'lucide-react';
import { validateAndNormalizeSpotify } from '../utils/musicEmbeds';
import MusicWidgetBase from './MusicWidgetBase';

const GUIDE_STEPS = [
  'Откройте нужный плейлист, альбом или трек в Spotify.',
  'Нажмите на кнопку «Поделиться» (Share).',
  'Выберите «Встроить плейлист» (Embed / HTML-код).',
  'Скопируйте <iframe> (или ссылку) и вставьте в поле.',
];

export default function SpotifyPlaylistWidget({ dark = true }) {
  return (
    <MusicWidgetBase
      provider="spotify"
      title="Spotify"
      subtitle="Тёмный встроенный плеер · автоконвертация ссылок"
      icon={Headphones}
      accentClass="bg-emerald-600 hover:bg-emerald-500 text-white"
      accentBadgeClass="border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
      placeholder="Вставьте <iframe> или ссылку https://open.spotify.com/playlist/..."
      guideSteps={GUIDE_STEPS}
      allowAttr="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      validateAndNormalize={validateAndNormalizeSpotify}
      dark={dark}
    />
  );
}
