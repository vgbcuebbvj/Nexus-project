import { memo, useId } from 'react';

/**
 * Объёмная волнистая снежная шапка (SVG) на верхней границе карточки виджета.
 * Плавно накапливается через CSS scaleY(var(--nexus-snow-level)) на GPU без reflow.
 */
function SnowCap({ visible = true }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `snow-grad-${uid}`;
  const highlightId = `snow-hi-${uid}`;
  const shadowId = `snow-sh-${uid}`;

  return (
    <div
      aria-hidden="true"
      className={`nexus-snow-cap pointer-events-none absolute -top-[4px] left-2 right-2 z-[25] h-[22px] overflow-visible ${
        visible ? '' : 'nexus-snow-cap-hidden'
      }`}
    >
      <svg
        viewBox="0 0 400 26"
        preserveAspectRatio="none"
        className="block h-full w-full"
        style={{ filter: 'drop-shadow(0 3px 4px rgba(15, 23, 42, 0.35))' }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="58%" stopColor="#e8f4ff" />
            <stop offset="100%" stopColor="#bae6fd" />
          </linearGradient>

          <linearGradient id={highlightId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.2)" />
            <stop offset="30%" stopColor="rgba(255,255,255,0.95)" />
            <stop offset="70%" stopColor="rgba(255,255,255,0.95)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.2)" />
          </linearGradient>

          <linearGradient id={shadowId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(125,211,252,0)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0.32)" />
          </linearGradient>
        </defs>

        {/* Основной объёмный сугроб с естественными волнами и свисающими каплями */}
        <path
          d="M 2 9
             C 18 2, 42 1, 66 5
             C 90 9, 108 1, 138 2
             C 168 3, 184 8, 212 4
             C 242 0, 268 1, 296 6
             C 322 10, 344 2, 372 4
             C 386 5, 395 7, 398 9
             C 399 13, 392 17, 381 16
             C 368 15, 360 22, 348 21
             C 334 20, 326 14, 308 16
             C 291 18, 282 24, 267 22
             C 252 20, 244 13, 226 15
             C 208 17, 198 25, 182 23
             C 166 21, 156 14, 136 16
             C 118 18, 106 23, 91 21
             C 76 19, 68 14, 52 16
             C 36 18, 26 20, 14 16
             C 5 14, 1 12, 2 9 Z"
          fill={`url(#${gradId})`}
        />

        {/* Лёгкое холодное затенение по нижней кромке сугроба */}
        <path
          d="M 6 13
             C 22 19, 36 18, 52 16
             C 68 14, 76 19, 91 21
             C 106 23, 118 18, 136 16
             C 156 14, 166 21, 182 23
             C 198 25, 208 17, 226 15
             C 244 13, 252 20, 267 22
             C 282 24, 291 18, 308 16
             C 326 14, 334 20, 348 21
             C 360 22, 368 15, 381 16
             C 390 17, 396 14, 397 11
             C 386 13, 370 12, 352 15
             C 332 18, 314 12, 292 14
             C 272 16, 252 18, 230 13
             C 206 16, 186 19, 164 13
             C 142 15, 118 19, 96 15
             C 72 12, 46 16, 6 13 Z"
          fill={`url(#${shadowId})`}
        />

        {/* Глянцевый верхний блик */}
        <path
          d="M 16 7
             C 40 3, 62 4, 86 6
             C 110 2, 136 3, 162 5
             M 206 6
             C 234 2, 264 3, 292 7
             C 320 4, 348 3, 378 6"
          fill="none"
          stroke={`url(#${highlightId})`}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default memo(SnowCap);
