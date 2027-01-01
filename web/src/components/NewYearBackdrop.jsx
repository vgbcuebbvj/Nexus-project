import { memo } from 'react';
import { LANDSCAPES, getNewYearBackground } from '../config/landscapes';

/**
 * Автоматический новогодний вариант текущего выбранного пейзажа
 * (горы / озеро / джунгли × день / ночь) без отдельной панели переключения сцен.
 */
function NewYearBackdrop({
  landscapeId,
  timeMode,
  brightness = 100,
  dimming = 18,
  visible = true,
}) {
  const activeLandscape =
    LANDSCAPES.find((item) => item.id === landscapeId) || LANDSCAPES[0];
  const overlayBlur = (dimming / 75) * 4;
  const activeVariant =
    activeLandscape.variants[timeMode] || activeLandscape.variants.night;

  return (
    <div
      className={`fixed inset-0 z-[1] overflow-hidden pointer-events-none transition-opacity duration-700 ease-in-out ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 transition-[filter] duration-500"
        style={{ filter: `brightness(${brightness}%)` }}
      >
        {['day', 'night'].map((mode) => {
          const active = mode === timeMode;
          const variant = activeLandscape.variants[mode];
          const nyBg = getNewYearBackground(activeLandscape.id, mode);

          return (
            <div
              key={`${activeLandscape.id}-${mode}-ny`}
              className={`absolute -inset-2 will-change-[opacity] transition-opacity duration-700 ease-in-out ${
                active ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                backgroundColor: variant.base,
                backgroundImage: nyBg.image
                  ? `url("${nyBg.image}")`
                  : variant.fallback,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
          );
        })}
      </div>

      {/* Мягкое зимнее затемнение и дымка для читаемости карточек */}
      <div
        className="absolute inset-0 transition-colors duration-500"
        style={{
          backgroundImage: activeLandscape.id === 'jungle' ? 'none' : activeVariant.mist,
          backgroundColor: `rgba(8, 18, 32, ${((timeMode === 'day' ? Math.max(dimming, 14) : dimming) / 100).toFixed(2)})`,
          backdropFilter:
            overlayBlur > 0.2 ? `blur(${overlayBlur.toFixed(1)}px)` : 'none',
          WebkitBackdropFilter:
            overlayBlur > 0.2 ? `blur(${overlayBlur.toFixed(1)}px)` : 'none',
        }}
      />

      {/* Деликатное морозное сияние в верхней части неба (усиливается ночью) */}
      <div
        className={`nexus-aurora absolute -inset-x-[16%] -top-[18%] h-[42%] transition-opacity duration-700 ${
          timeMode === 'day' ? 'opacity-25' : 'opacity-70'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 52% 45% at 32% 42%, rgba(56, 189, 248, 0.16) 0%, transparent 72%), radial-gradient(ellipse 48% 42% at 68% 36%, rgba(52, 211, 153, 0.12) 0%, transparent 74%)',
        }}
      />
    </div>
  );
}

export default memo(NewYearBackdrop);
