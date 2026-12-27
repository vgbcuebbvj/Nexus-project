import { Music2 } from 'lucide-react';
import { validateAndNormalizeYandex } from '../utils/musicEmbeds';
import MusicWidgetBase from './MusicWidgetBase';

const GUIDE_STEPS = [
  'Откройте нужный плейлист, альбом или трек в Яндекс Музыке.',
  'Нажмите на кнопку «Поделиться» рядом с названием.',
  'Выберите пункт «HTML-код».',
  'Скопируйте тег <iframe> и вставьте его в поле.',
];

export default function YandexMusicWidget({ dark = true }) {
  return (
    <MusicWidgetBase
      provider="yandex"
      title="Яндекс Музыка"
      subtitle="Встроенные плейлисты, альбомы и треки"
      icon={Music2}
      accentClass="bg-amber-500 hover:bg-amber-400 text-slate-950"
      accentBadgeClass="border-amber-400/35 bg-amber-500/15 text-amber-300"
      placeholder='Вставьте <iframe src="https://music.yandex.ru/iframe/...">...'
      guideSteps={GUIDE_STEPS}
      allowAttr="autoplay; clipboard-write; encrypted-media"
      validateAndNormalize={validateAndNormalizeYandex}
      dark={dark}
    />
  );
}
