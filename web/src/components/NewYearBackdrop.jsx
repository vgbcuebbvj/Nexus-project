import { memo, useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import forestImg from '../assets/newyear/forest.jpg';
import cityImg from '../assets/newyear/city.jpg';
import cabinImg from '../assets/newyear/cabin.jpg';

const SCENES = [
  { id: 'forest', label: 'Зимний лес', image: forestImg },
  { id: 'city', label: 'Ночной город', image: cityImg },
  { id: 'cabin', label: 'Домик в горах', image: cabinImg },
];

const SCENE_STORAGE_KEY = 'nexus_newyear_scene_v1';

function loadSceneIndex() {
  try {
    const saved = localStorage.getItem(SCENE_STORAGE_KEY);
    const idx = SCENES.findIndex((s) => s.id === saved);
    return idx >= 0 ? idx : 0;
  } catch {
    return 0;
  }
}

function saveSceneId(id) {
  try {
    localStorage.setItem(SCENE_STORAGE_KEY, id);
  } catch {
    // Ignore storage quota errors
  }
}

function NewYearBackdrop({ visible = true }) {
  const [sceneIdx, setSceneIdx] = useState(loadSceneIndex);

  // Плавное переключение сцен каждые 25 сек (на паузе при скрытой вкладке или выключенном режиме)
  useEffect(() => {
    if (!visible) return undefined;
    const id = setInterval(() => {
      if (document.hidden) return;
      setSceneIdx((prev) => (prev + 1) % SCENES.length);
    }, 25_000);
    return () => clearInterval(id);
  }, [visible]);

  const handleSelect = (idx) => {
    setSceneIdx(idx);
    saveSceneId(SCENES[idx].id);
  };

  return (
    <>
      {/* Полноценные зимние / новогодние пейзажи с плавным кроссфейдом (700ms ease-in-out) */}
      <div
        className={`fixed inset-0 z-[1] overflow-hidden bg-[#050d1a] pointer-events-none transition-opacity duration-700 ease-in-out ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      >
        {SCENES.map((scene, idx) => {
          const active = idx === sceneIdx;
          return (
            <div
              key={scene.id}
              className={`absolute -inset-2 bg-cover bg-center will-change-[opacity] transition-opacity duration-[1600ms] ease-in-out ${
                active ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                backgroundImage: `url("${scene.image}")`,
              }}
            />
          );
        })}

        {/* Мягкое живое сияние поверх зимнего неба */}
        <div
          className="nexus-aurora absolute -inset-x-[16%] -top-[18%] h-[48%]"
          style={{
            background:
              'radial-gradient(ellipse 52% 45% at 32% 42%, rgba(56, 189, 248, 0.14) 0%, transparent 72%), radial-gradient(ellipse 48% 42% at 68% 36%, rgba(52, 211, 153, 0.11) 0%, transparent 74%)',
          }}
        />

        {/* Полупрозрачная затемняющая вуаль для идеальной читаемости карточек */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4, 12, 26, 0.42) 0%, rgba(4, 12, 26, 0.32) 48%, rgba(3, 9, 20, 0.56) 100%)',
          }}
        />

        {/* Деликатный снежный берег в самом низу экрана */}
        <svg
          viewBox="0 0 1440 86"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-[56px] w-full opacity-35"
        >
          <path
            d="M0 44 C180 18 360 66 560 40 C760 14 960 62 1180 34 C1300 20 1380 28 1440 42 L1440 86 L0 86 Z"
            fill="#e0f2fe"
          />
          <path
            d="M0 60 C220 40 440 76 680 54 C920 32 1160 72 1440 50 L1440 86 L0 86 Z"
            fill="#bae6fd"
          />
        </svg>
      </div>

      {/* Компактный переключатель 3 новогодних пейзажей внизу слева */}
      <div
        className={`fixed z-30 hidden sm:flex items-center gap-1 rounded-full border border-cyan-200/20 bg-slate-950/65 px-2 py-1 text-[10px] text-slate-200 shadow-lg backdrop-blur-md transition-opacity duration-500 ease-in-out ${
          visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{
          bottom: 'max(0.875rem, env(safe-area-inset-bottom))',
          left: 'max(1rem, env(safe-area-inset-left))',
        }}
      >
        <Sparkles className="w-3 h-3 text-amber-300 shrink-0 mr-0.5" />
        {SCENES.map((scene, idx) => {
          const active = idx === sceneIdx;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => handleSelect(idx)}
              className={`rounded-full px-2 py-0.5 whitespace-nowrap font-medium transition ${
                active
                  ? 'bg-cyan-400/25 text-white ring-1 ring-cyan-300/40'
                  : 'text-slate-300/80 hover:text-white'
              }`}
            >
              {scene.label}
            </button>
          );
        })}
      </div>
    </>
  );
}

export default memo(NewYearBackdrop);
