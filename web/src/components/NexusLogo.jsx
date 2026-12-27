import { useId } from 'react';

// Скруглённый ромб (SVG path в viewBox 0 0 64 64)
const DIAMOND_PATH =
  'M 29.2 6.8 Q 32 4 34.8 6.8 L 57.2 29.2 Q 60 32 57.2 34.8 L 34.8 57.2 Q 32 60 29.2 57.2 L 6.8 34.8 Q 4 32 6.8 29.2 Z';

export default function NexusLogo({
  size = 36,
  animated = true,
  lowPower = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `nexus-wave-grad-${uid}`;
  const fillId = `nexus-fill-grad-${uid}`;
  const glowId = `nexus-glow-${uid}`;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-label="NEXUS"
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className="overflow-visible"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="52%" stopColor="#bae6fd" />
            <stop offset="100%" stopColor="#818cf8" />
          </linearGradient>

          <linearGradient id={fillId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(14, 165, 233, 0.22)" />
            <stop offset="55%" stopColor="rgba(10, 20, 36, 0.62)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0.72)" />
          </linearGradient>

          {!lowPower && (
            <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="2.1" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          )}
        </defs>

        {/* Подложка и тонкая фоновая рамка ромба */}
        <path
          d={DIAMOND_PATH}
          fill={`url(#${fillId})`}
          stroke="rgba(186, 230, 253, 0.24)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Мягкий след волны света */}
        <path
          d={DIAMOND_PATH}
          pathLength="100"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeDasharray="24 76"
          opacity={lowPower ? '0.26' : '0.34'}
          filter={lowPower ? undefined : `url(#${glowId})`}
          className={animated ? 'nexus-logo-wave' : 'nexus-logo-wave-static'}
        />

        {/* Основная бегущая волна света по границе ромба */}
        <path
          d={DIAMOND_PATH}
          pathLength="100"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeDasharray="22 78"
          style={
            lowPower
              ? undefined
              : {
                  filter: `url(#${glowId}) drop-shadow(0 0 4px rgba(56, 189, 248, 0.65))`,
                }
          }
          className={animated ? 'nexus-logo-wave' : 'nexus-logo-wave-static'}
        />

        {/* Центральный символ «N» */}
        <path
          d="M 24 41 V 23 L 40 41 V 23"
          fill="none"
          stroke="#f0f9ff"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={
            lowPower
              ? undefined
              : {
                  filter: 'drop-shadow(0 0 3px rgba(125, 211, 252, 0.55))',
                }
          }
        />
      </svg>
    </span>
  );
}
