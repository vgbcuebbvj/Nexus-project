import { memo, useEffect, useRef } from 'react';

function createFlake(width, height, randomY = false) {
  const size = 1.1 + Math.random() * 3.1;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -10 - Math.random() * 40,
    size,
    speedY: 0.45 + size * 0.28 + Math.random() * 0.45,
    swayAmp: 0.35 + Math.random() * 0.85,
    swaySpeed: 0.008 + Math.random() * 0.015,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.35 + Math.random() * 0.55,
  };
}

function SnowfallOverlay({ visible = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const isMobile =
      window.matchMedia?.('(max-width: 768px), (pointer: coarse)').matches || false;
    const maxDpr = isMobile ? 1.25 : 2;
    const flakeCount = isMobile ? 42 : 105;

    let width = window.visualViewport?.width || window.innerWidth;
    let height = window.visualViewport?.height || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    const resize = () => {
      width = Math.round(window.visualViewport?.width || window.innerWidth);
      height = Math.round(window.visualViewport?.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const flakes = Array.from({ length: flakeCount }, () =>
      createFlake(width, height, true),
    );
    const fallingChunks = [];

    // При тряске сбрасываем снежные хлопья с верхней кромки всех видимых карточек
    const spawnShakeBurst = () => {
      const cards = document.querySelectorAll('.nexus-glass-card');
      const maxTotalChunks = isMobile ? 120 : 280;

      cards.forEach((card) => {
        if (fallingChunks.length >= maxTotalChunks) return;
        const rect = card.getBoundingClientRect();
        if (rect.width < 40 || rect.bottom < 0 || rect.top > height) return;

        const count = Math.min(
          isMobile ? 12 : 24,
          Math.max(8, Math.round(rect.width / 22)),
        );
        for (let i = 0; i < count; i += 1) {
          fallingChunks.push({
            x: rect.left + 14 + Math.random() * Math.max(10, rect.width - 28),
            y: Math.max(0, rect.top + Math.random() * 6),
            vx: (Math.random() - 0.5) * 3.8,
            vy: 0.6 + Math.random() * 2.4,
            gravity: 0.14 + Math.random() * 0.1,
            size: 1.8 + Math.random() * 3.8,
            alpha: 0.75 + Math.random() * 0.25,
            decay: 0.011 + Math.random() * 0.01,
          });
        }
      });
    };

    const onOrientation = () => {
      // Короткая задержка позволяет браузеру завершить перерасчёт размеров после поворота
      setTimeout(resize, 120);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', onOrientation);
    window.visualViewport?.addEventListener('resize', resize);
    window.addEventListener('nexus:snow-shake', spawnShakeBurst);

    let rafId = 0;
    let paused = document.hidden;
    let time = 0;

    const render = () => {
      if (paused) {
        rafId = 0;
        return;
      }

      time += 1;
      ctx.clearRect(0, 0, width, height);

      // Фоновый снегопад с лёгким синусоидальным ветром
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speedY;
        f.x += Math.sin(time * f.swaySpeed + f.phase) * f.swayAmp;

        if (f.y > height + 10) {
          flakes[i] = createFlake(width, height, false);
          continue;
        }
        if (f.x < -12) f.x = width + 10;
        else if (f.x > width + 12) f.x = -10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240, 249, 255, ${f.alpha.toFixed(2)})`;
        ctx.fill();
      }

      // Сброшенные при тряске хлопья снега, падающие с шапок виджетов
      for (let i = fallingChunks.length - 1; i >= 0; i -= 1) {
        const c = fallingChunks[i];
        c.vy += c.gravity;
        c.x += c.vx;
        c.y += c.vy;
        c.alpha -= c.decay;

        if (c.alpha <= 0.02 || c.y > height + 18) {
          fallingChunks.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.arc(c.x, c.y, c.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${c.alpha.toFixed(2)})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused && !rafId) {
        rafId = requestAnimationFrame(render);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (!paused) {
      rafId = requestAnimationFrame(render);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', resize);
      window.removeEventListener('nexus:snow-shake', spawnShakeBurst);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, width, height);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[15] transition-opacity duration-700 ease-in-out ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}

export default memo(SnowfallOverlay);
