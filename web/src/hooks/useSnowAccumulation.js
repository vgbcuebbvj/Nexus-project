import { useCallback, useEffect, useRef } from 'react';

const MAX_SNOW_HEIGHT_PX = 13;
const GROW_INTERVAL_MS = 1800;
const GROW_STEP = 0.036; // ~50 секунд до полного мягкого сугроба
const SHAKE_COOLDOWN_MS = 1200;

/**
 * Управляет постепенным накоплением снега на карточках (--nexus-snow-level / --nexus-snow-px)
 * и его сбросом при тряске мыши, активном перетаскивании виджета или тряске телефона.
 * При enabled=false не создаёт таймеров и не вешает никаких обработчиков событий.
 */
export function useSnowAccumulation(enabled, containerRef) {
  const snowLevelRef = useRef(0);
  const lastShakeAtRef = useRef(0);

  const applySnowCss = useCallback(
    (level) => {
      const clamped = Math.max(0, Math.min(1, level));
      snowLevelRef.current = clamped;
      const el = containerRef?.current;
      if (!el) return;
      el.style.setProperty('--nexus-snow-level', clamped.toFixed(3));
      el.style.setProperty(
        '--nexus-snow-px',
        `${(clamped * MAX_SNOW_HEIGHT_PX).toFixed(1)}px`,
      );
    },
    [containerRef],
  );

  const triggerShake = useCallback(() => {
    if (!enabled) return;
    const now = performance.now();
    if (now - lastShakeAtRef.current < SHAKE_COOLDOWN_MS) return;
    if (snowLevelRef.current < 0.08) return;

    lastShakeAtRef.current = now;
    applySnowCss(0);
    window.dispatchEvent(new CustomEvent('nexus:snow-shake'));
  }, [applySnowCss, enabled]);

  useEffect(() => {
    const el = containerRef?.current;
    if (!enabled) {
      snowLevelRef.current = 0;
      if (el) {
        el.style.setProperty('--nexus-snow-level', '0');
        el.style.setProperty('--nexus-snow-px', '0px');
      }
      return undefined;
    }

    // Стартуем с небольшой заметной шапки снега, чтобы эффект сразу был виден
    applySnowCss(0.28);

    const growTimer = setInterval(() => {
      if (document.hidden) return;
      if (snowLevelRef.current < 1) {
        applySnowCss(snowLevelRef.current + GROW_STEP);
      }
    }, GROW_INTERVAL_MS);

    // 1. Детект быстрой тряски мышкой влево-вправо (ПК)
    let lastX = null;
    let lastTime = 0;
    let lastDir = 0;
    const reversals = [];

    const onMouseMove = (e) => {
      const now = performance.now();
      if (lastX === null) {
        lastX = e.clientX;
        lastTime = now;
        return;
      }

      const dt = Math.max(8, now - lastTime);
      const dx = e.clientX - lastX;
      const speed = Math.abs(dx) / (dt / 1000); // px/sec

      if (Math.abs(dx) > 10 && speed > 520) {
        const dir = dx > 0 ? 1 : -1;
        if (lastDir !== 0 && dir !== lastDir) {
          reversals.push(now);
          while (reversals.length > 0 && now - reversals[0] > 600) {
            reversals.shift();
          }
          if (reversals.length >= 3) {
            reversals.length = 0;
            triggerShake();
          }
        }
        lastDir = dir;
      }

      lastX = e.clientX;
      lastTime = now;
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });

    // 2. Безопасный детект тряски на мобильных устройствах (DeviceMotionEvent)
    let lastAccel = null;
    const onDeviceMotion = (e) => {
      const acc = e.accelerationIncludingGravity || e.acceleration;
      if (!acc || (acc.x === null && acc.y === null && acc.z === null)) return;

      const x = acc.x || 0;
      const y = acc.y || 0;
      const z = acc.z || 0;

      if (lastAccel) {
        const delta =
          Math.abs(x - lastAccel.x) +
          Math.abs(y - lastAccel.y) +
          Math.abs(z - lastAccel.z);
        if (delta > 18) {
          triggerShake();
        }
      }
      lastAccel = { x, y, z };
    };

    const hasDeviceMotion =
      typeof window !== 'undefined' && typeof window.DeviceMotionEvent !== 'undefined';
    if (hasDeviceMotion) {
      window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
    }

    return () => {
      clearInterval(growTimer);
      window.removeEventListener('mousemove', onMouseMove);
      if (hasDeviceMotion) {
        window.removeEventListener('devicemotion', onDeviceMotion);
      }
    };
  }, [applySnowCss, containerRef, enabled, triggerShake]);

  return { triggerShake };
}
