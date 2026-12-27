import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bookmark,
  Bot,
  Braces,
  Calendar,
  Check,
  Clipboard,
  CloudSun,
  Code2,
  Coins,
  Cpu,
  Database,
  FileText,
  Flame,
  Globe,
  Heart,
  Hourglass,
  Image,
  KeyRound,
  Layers,
  ListChecks,
  Mail,
  MapPin,
  Mic,
  Minus,
  Moon,
  Palette,
  Plus,
  Radio,
  Rss,
  Search,
  Send,
  Shield,
  Sparkles,
  StickyNote,
  Target,
  Type,
  Video,
  Wallet,
  Zap,
} from 'lucide-react';
import NexusLogo from './NexusLogo';

// Автоматически собираем все сгенерированные пейзажи для слайд-шоу на фоне
const introSlideModules = import.meta.glob(
  '../assets/intro/*.{jpg,jpeg,webp,png}',
  { eager: true, import: 'default' },
);
const extraLandscapeModules = import.meta.glob(
  '../assets/backgrounds/{mountains-day,lake-day,jungle-day}.jpg',
  { eager: true, import: 'default' },
);

const SLIDESHOW_IMAGES = [
  ...Object.values(introSlideModules),
  ...Object.values(extraLandscapeModules),
].filter(Boolean);

const SLIDE_INTERVAL_MS = 6500;

// Точный правильный шестиугольник (все 6 сторон равны, углы по 120°)
const HEX_CLIP =
  'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';
const HEX_ASPECT = 2 / Math.sqrt(3);

const FILLER_HEXES = [
  { title: 'Заметки', badge: 'В хабе', icon: StickyNote },
  { title: 'Погода', badge: 'В хабе', icon: CloudSun },
  { title: 'Telegram', badge: 'В хабе', icon: Send },
  { title: 'Фокус', badge: 'Скоро', icon: Target },
  { title: 'AI-поиск', badge: 'Скоро', icon: Bot },
  { title: 'Пресеты', badge: 'В хабе', icon: Layers },
  { title: 'Трекер', badge: 'Скоро', icon: Activity },
  { title: 'Календарь', badge: 'Скоро', icon: Calendar },
  { title: 'Привычки', badge: 'Скоро', icon: Flame },
  { title: 'Помодоро', badge: 'Скоро', icon: Hourglass },
  { title: 'Буфер', badge: 'Скоро', icon: Clipboard },
  { title: 'Курсы', badge: 'Скоро', icon: Coins },
  { title: 'Цвета', badge: 'Скоро', icon: Palette },
  { title: 'Шрифты', badge: 'Скоро', icon: Type },
  { title: 'Markdown', badge: 'Скоро', icon: FileText },
  { title: 'JSON', badge: 'Скоро', icon: Braces },
  { title: 'RSS', badge: 'Скоро', icon: Rss },
  { title: 'Чек-лист', badge: 'Скоро', icon: ListChecks },
  { title: 'Радио', badge: 'Скоро', icon: Radio },
  { title: 'Закладки', badge: 'Скоро', icon: Bookmark },
  { title: 'Сон', badge: 'Скоро', icon: Moon },
  { title: 'Здоровье', badge: 'Скоро', icon: Heart },
  { title: 'Поиск', badge: 'Скоро', icon: Search },
  { title: 'Код', badge: 'Скоро', icon: Code2 },
  { title: 'База', badge: 'Скоро', icon: Database },
  { title: 'Ключи', badge: 'Скоро', icon: KeyRound },
  { title: 'Почта', badge: 'Скоро', icon: Mail },
  { title: 'Локации', badge: 'Скоро', icon: MapPin },
  { title: 'Диктофон', badge: 'Скоро', icon: Mic },
  { title: 'Защита', badge: 'Скоро', icon: Shield },
  { title: 'Видео', badge: 'Скоро', icon: Video },
  { title: 'Бюджет', badge: 'Скоро', icon: Wallet },
  { title: 'Быстро', badge: 'Скоро', icon: Zap },
  { title: 'Галерея', badge: 'Скоро', icon: Image },
  { title: 'Процессы', badge: 'Скоро', icon: Cpu },
  { title: 'Мир', badge: 'Скоро', icon: Globe },
  { title: 'Идеи', badge: 'Скоро', icon: Sparkles },
];

const DRAG_THRESHOLD_PX = 6;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 1.28;
const DEFAULT_ZOOM = 0.94;

// Направленный свет (верх-лево-перед)
const LIGHT_DIR = normalize([-0.42, -0.38, 0.82]);

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function mulMat3(A, B) {
  const out = new Array(9);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      out[r * 3 + c] =
        A[r * 3 + 0] * B[0 * 3 + c] +
        A[r * 3 + 1] * B[1 * 3 + c] +
        A[r * 3 + 2] * B[2 * 3 + c];
    }
  }
  return out;
}

function applyMat3(M, v) {
  return [
    M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
    M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
    M[6] * v[0] + M[7] * v[1] + M[8] * v[2],
  ];
}

function rotXMat(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}

function rotYMat(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}

function orthonormalize(M) {
  const x = normalize([M[0], M[3], M[6]]);
  const yRaw = [M[1], M[4], M[7]];
  const dxy = dot(x, yRaw);
  const y = normalize([
    yRaw[0] - dxy * x[0],
    yRaw[1] - dxy * x[1],
    yRaw[2] - dxy * x[2],
  ]);
  const z = cross(x, y);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

function buildGeodesicSphere() {
  const phi = (1 + Math.sqrt(5)) / 2;
  const baseVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ].map(normalize);

  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  const verts = [...baseVerts];
  const midpointCache = new Map();

  const getMidpoint = (i, j) => {
    const key = i < j ? `${i}-${j}` : `${j}-${i}`;
    if (midpointCache.has(key)) return midpointCache.get(key);
    const a = verts[i];
    const b = verts[j];
    const mid = normalize([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
    const idx = verts.length;
    verts.push(mid);
    midpointCache.set(key, idx);
    return idx;
  };

  for (const [a, b, c] of faces) {
    getMidpoint(a, b);
    getMidpoint(b, c);
    getMidpoint(c, a);
  }

  const anchor = verts[5];
  const target = [0, 0, 1];
  const alignAxis = cross(anchor, target);
  const sinA = Math.hypot(alignAxis[0], alignAxis[1], alignAxis[2]);
  const cosA = dot(anchor, target);

  const rotateAlign = (v) => {
    if (sinA < 1e-6) return v;
    const k = normalize(alignAxis);
    const kCrossV = cross(k, v);
    const kDotV = dot(k, v);
    return [
      v[0] * cosA + kCrossV[0] * sinA + k[0] * kDotV * (1 - cosA),
      v[1] * cosA + kCrossV[1] * sinA + k[1] * kDotV * (1 - cosA),
      v[2] * cosA + kCrossV[2] * sinA + k[2] * kDotV * (1 - cosA),
    ];
  };

  const aligned = verts.map((v) => normalize(rotateAlign(v)));
  aligned.sort((a, b) => b[2] - a[2]);

  return aligned.map((n) => ({ n }));
}

const GEODESIC_NODES = buildGeodesicSphere(); // 42 узла
const IDENTITY_MAT = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function buildSphereTiles(apps) {
  let appIdx = 0;
  let fillerIdx = 0;

  return GEODESIC_NODES.map((node, i) => {
    if (i === 0) {
      return { kind: 'brand', key: 'nexus-brand', node };
    }
    if (appIdx < apps.length) {
      const app = apps[appIdx];
      appIdx += 1;
      return { kind: 'widget', key: `widget-${app.id}`, app, node };
    }
    const filler = FILLER_HEXES[fillerIdx % FILLER_HEXES.length];
    fillerIdx += 1;
    return { kind: 'filler', key: `filler-${i}`, filler, node };
  });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function HexGlobeSelector({
  apps,
  selectedApps,
  onToggleApp,
  onEnterHub,
  hidden = false,
  animated = true,
}) {
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [rotMat, setRotMat] = useState(IDENTITY_MAT);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  // Плавный подъём сферы снизу к центру при заходе на сайт
  const [arrived, setArrived] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [baseSlideSrc, setBaseSlideSrc] = useState(() => SLIDESHOW_IMAGES[0] || '');
  const [topSlideSrc, setTopSlideSrc] = useState(null);
  const [topVisible, setTopVisible] = useState(false);

  const stageRef = useRef(null);
  const draggingRef = useRef(false);
  const hoveredRef = useRef(false);
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const movedRef = useRef(false);
  const velocityRef = useRef({ yaw: 0, pitch: 0 });
  const rotMatRef = useRef(IDENTITY_MAT);
  const zoomRef = useRef(DEFAULT_ZOOM);
  const targetZoomRef = useRef(DEFAULT_ZOOM);
  const activePointersRef = useRef(new Map());
  const pinchStartDistRef = useRef(null);
  const pinchStartZoomRef = useRef(DEFAULT_ZOOM);
  const frameCountRef = useRef(0);

  useEffect(() => {
    let r1 = 0;
    let r2 = 0;
    r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        setArrived(true);
      });
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, []);

  // Плавный 2-слойный crossfade слайд-шоу с предзагрузкой следующего фото
  useEffect(() => {
    if (SLIDESHOW_IMAGES.length <= 1 || hidden) return undefined;

    // Предзагружаем следующий кадр заранее, чтобы переход шёл без рывков
    const nextIdx = (slideIndex + 1) % SLIDESHOW_IMAGES.length;
    const preloader = new window.Image();
    preloader.src = SLIDESHOW_IMAGES[nextIdx];

    const id = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % SLIDESHOW_IMAGES.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(id);
  }, [hidden, slideIndex]);

  useEffect(() => {
    const nextSrc = SLIDESHOW_IMAGES[slideIndex];
    if (!nextSrc || nextSrc === baseSlideSrc) return undefined;

    let r1 = 0;
    let r2 = 0;
    let doneTimer = 0;

    r1 = requestAnimationFrame(() => {
      setTopSlideSrc(nextSrc);
      setTopVisible(false);
      r2 = requestAnimationFrame(() => {
        setTopVisible(true);
      });
    });

    doneTimer = setTimeout(() => {
      setBaseSlideSrc(nextSrc);
      setTopSlideSrc(null);
      setTopVisible(false);
    }, 2250);

    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(doneTimer);
    };
  }, [slideIndex, baseSlideSrc]);

  useEffect(() => {
    const handleResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Плавный zoom колёсиком мыши
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;

    const handleWheel = (e) => {
      e.preventDefault();
      targetZoomRef.current = clamp(
        targetZoomRef.current - e.deltaY * 0.0009,
        MIN_ZOOM,
        MAX_ZOOM,
      );
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  // Цикл 3D-вращения, инерции и зума (при скрытии останавливается полностью)
  useEffect(() => {
    if (hidden) return undefined;
    let frameId = 0;

    const tick = () => {
      let dirty = false;
      const z = zoomRef.current;
      const tz = targetZoomRef.current;

      if (Math.abs(tz - z) > 0.001) {
        const nextZ = z + (animated ? (tz - z) * 0.14 : tz - z);
        zoomRef.current = nextZ;
        setZoom(nextZ);
      }

      if (!draggingRef.current && activePointersRef.current.size < 2) {
        let { yaw, pitch } = velocityRef.current;

        if (animated) {
          const hasInertia = Math.abs(yaw) > 0.00018 || Math.abs(pitch) > 0.00018;
          if (hasInertia) {
            let next = mulMat3(rotYMat(yaw), rotMatRef.current);
            next = mulMat3(rotXMat(pitch), next);
            rotMatRef.current = next;
            yaw *= 0.945;
            pitch *= 0.945;
            velocityRef.current = { yaw, pitch };
            dirty = true;
          } else if (!hoveredRef.current) {
            rotMatRef.current = mulMat3(rotYMat(0.002), rotMatRef.current);
            dirty = true;
          }
        } else {
          velocityRef.current = { yaw: 0, pitch: 0 };
        }
      }

      if (dirty) {
        frameCountRef.current += 1;
        if (frameCountRef.current % 16 === 0) {
          rotMatRef.current = orthonormalize(rotMatRef.current);
        }
        setRotMat(rotMatRef.current);
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [animated, hidden]);

  const isMobile = viewport.w < 768;
  const tiles = useMemo(() => buildSphereTiles(apps), [apps]);

  const baseRadius = isMobile
    ? Math.min(viewport.w * 0.48, viewport.h * 0.38, 250)
    : Math.min(viewport.w * 0.4, viewport.h * 0.5, 420);
  const sphereRadius = baseRadius * (0.56 + zoom * 0.62);

  const hexW = sphereRadius * 0.425;
  const hexH = hexW * HEX_ASPECT;
  const perspectivePx = sphereRadius * 3.4;
  const coreDiameter = sphereRadius * 1.94;

  const adjustZoom = (nextZoom) => {
    targetZoomRef.current = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
  };

  const getPinchDistance = () => {
    const pts = Array.from(activePointersRef.current.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  };

  const handlePointerDown = (e) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      draggingRef.current = false;
      pinchStartDistRef.current = getPinchDistance();
      pinchStartZoomRef.current = targetZoomRef.current;
      movedRef.current = true;
      return;
    }

    draggingRef.current = true;
    movedRef.current = false;
    velocityRef.current = { yaw: 0, pitch: 0 };
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointersRef.current.size === 2 && pinchStartDistRef.current) {
      const dist = getPinchDistance();
      if (dist) {
        const ratio = dist / pinchStartDistRef.current;
        targetZoomRef.current = clamp(pinchStartZoomRef.current * ratio, MIN_ZOOM, MAX_ZOOM);
      }
      return;
    }

    if (!draggingRef.current) return;

    const totalDx = e.clientX - pointerStartRef.current.x;
    const totalDy = e.clientY - pointerStartRef.current.y;
    if (Math.hypot(totalDx, totalDy) > DRAG_THRESHOLD_PX) {
      movedRef.current = true;
    }

    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };

    const speed = 1 / Math.max(200, sphereRadius * 0.92);
    const yaw = dx * speed;
    const pitch = -dy * speed;

    let next = mulMat3(rotYMat(yaw), rotMatRef.current);
    next = mulMat3(rotXMat(pitch), next);
    rotMatRef.current = orthonormalize(next);

    if (animated) {
      velocityRef.current = { yaw: yaw * 0.72, pitch: pitch * 0.72 };
    }

    setRotMat(rotMatRef.current);
  };

  const handlePointerUp = (e) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      draggingRef.current = false;
    }
  };

  const handleWidgetClick = (appId) => {
    if (movedRef.current) return;
    onToggleApp(appId);
  };

  const zoomPercent = Math.round(zoom * 100);
  const iconBoxSize = Math.max(28, Math.round(hexW * 0.31));
  const iconGlyphSize = Math.max(15, Math.round(hexW * 0.16));
  const logoSize = Math.max(34, Math.round(hexW * 0.39));

  const visibleTiles = [];
  for (const tile of tiles) {
    const n = applyMat3(rotMat, tile.node.n);
    if (n[2] < -0.1) continue;

    const ndotl = clamp(dot(n, LIGHT_DIR), 0, 1);
    const limbFade = clamp((n[2] + 0.04) / 0.36, 0, 1);
    const labelFade = clamp((n[2] - 0.12) / 0.34, 0, 1);
    const shade = 0.48 + ndotl * 0.52;

    const tx = n[0] * sphereRadius;
    const ty = n[1] * sphereRadius;
    const tz = n[2] * sphereRadius;

    const rawU = [1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]];
    const uLen = Math.hypot(rawU[0], rawU[1], rawU[2]);
    const u =
      uLen > 1e-4 ? [rawU[0] / uLen, rawU[1] / uLen, rawU[2] / uLen] : [1, 0, 0];
    const v = normalize(cross(n, u));

    const proj = perspectivePx / Math.max(120, perspectivePx - tz);
    const screenX = tx * proj;
    const screenY = ty * proj;

    visibleTiles.push({
      tile,
      n,
      u,
      v,
      tx,
      ty,
      tz,
      screenX,
      screenY,
      limbFade,
      labelFade,
      shade,
    });
  }

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden bg-[#10202e] text-slate-100 select-none transition-all duration-700 ease-out ${
        hidden
          ? 'opacity-0 scale-105 blur-md pointer-events-none'
          : 'opacity-100 scale-100 blur-0'
      }`}
    >
      {/* Плавное 2-слойное слайд-шоу пейзажей: нижний кадр + плавно проявляющийся верхний */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {baseSlideSrc ? (
          <>
            <div
              className="absolute -inset-2"
              style={{
                backgroundImage: `url("${baseSlideSrc}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
            {topSlideSrc && (
              <div
                className="absolute -inset-2 will-change-[opacity,transform]"
                style={{
                  backgroundImage: `url("${topSlideSrc}")`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  opacity: topVisible ? 1 : 0,
                  transform: topVisible ? 'scale(1.03)' : 'scale(1.0)',
                  transitionProperty: 'opacity, transform',
                  transitionDuration: '2200ms, 6500ms',
                  transitionTimingFunction: 'ease-in-out, ease-out',
                }}
              />
            )}
          </>
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(160deg, #2d5a78 0%, #3d7588 45%, #1d3c4d 100%)',
            }}
          />
        )}

        {/* Мягкая дымка поверх фото для идеальной читаемости стеклянной сферы */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 72% at 50% 48%, rgba(10, 22, 34, 0.14) 0%, rgba(6, 15, 26, 0.42) 100%)',
          }}
        />
      </div>

      {/* Интерактивная стеклянная 3D-сфера с плавным подъёмом к центру при заходе */}
      <div
        ref={stageRef}
        className={`absolute inset-0 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none overflow-hidden transition-all duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          arrived ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-24 scale-[0.93] opacity-0'
        }`}
        style={{ perspective: `${perspectivePx.toFixed(0)}px` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={(e) => {
          handlePointerUp(e);
          hoveredRef.current = false;
        }}
        onPointerEnter={() => {
          hoveredRef.current = true;
        }}
      >
        {/* СЛОЙ 1: Прозрачное стеклянное ядро и 3D-соты */}
        <div
          className="relative"
          style={{
            width: 0,
            height: 0,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Лёгкий светлый стеклянный ореол */}
          <div
            className="pointer-events-none absolute left-0 top-0 rounded-full"
            style={{
              width: coreDiameter * 1.12,
              height: coreDiameter * 1.12,
              transform: 'translate(-50%, -50%) translateZ(-2px)',
              background:
                'radial-gradient(circle, rgba(224, 242, 254, 0.18) 46%, rgba(186, 230, 253, 0.06) 66%, transparent 74%)',
              filter: 'blur(12px)',
            }}
            aria-hidden="true"
          />

          {/* Стеклянно-прозрачное ядро сферы (без тяжёлого backdrop-filter на GPU) */}
          <div
            className="pointer-events-none absolute left-0 top-0 rounded-full"
            style={{
              width: coreDiameter,
              height: coreDiameter,
              transform: 'translate(-50%, -50%) translateZ(0px)',
              background:
                'radial-gradient(circle at 30% 24%, rgba(255, 255, 255, 0.22) 0%, rgba(186, 230, 253, 0.12) 26%, rgba(15, 29, 46, 0.34) 62%, rgba(7, 15, 27, 0.56) 100%)',
              boxShadow:
                'inset 0 1px 28px rgba(255, 255, 255, 0.24), inset -28px -36px 68px rgba(4, 10, 20, 0.36), 0 24px 64px -20px rgba(0, 0, 0, 0.4)',
              border: '1px solid rgba(255, 255, 255, 0.28)',
            }}
            aria-hidden="true"
          />

          {/* Стеклянные 3D-оболочки правильных шестиугольников */}
          {visibleTiles.map(({ tile, n, u, v, tx, ty, tz, limbFade, shade }) => {
            const shellMatrix = `matrix3d(${u[0].toFixed(4)},${u[1].toFixed(4)},${u[2].toFixed(4)},0,${v[0].toFixed(4)},${v[1].toFixed(4)},${v[2].toFixed(4)},0,${n[0].toFixed(4)},${n[1].toFixed(4)},${n[2].toFixed(4)},0,${tx.toFixed(1)},${ty.toFixed(1)},${tz.toFixed(1)},1)`;

            const shellStyle = {
              width: hexW,
              height: hexH,
              left: 0,
              top: 0,
              transform: `${shellMatrix} translate(-50%, -50%)`,
              transformOrigin: '0 0',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              zIndex: Math.round((n[2] + 1) * 50),
            };

            if (tile.kind === 'brand') {
              return (
                <div
                  key={tile.key}
                  className="pointer-events-none absolute"
                  style={{
                    ...shellStyle,
                    opacity: limbFade,
                    filter: `brightness(${(0.84 + shade * 0.24).toFixed(2)})`,
                  }}
                >
                  <div
                    className="relative h-full w-full"
                    style={{
                      clipPath: HEX_CLIP,
                      background:
                        'linear-gradient(145deg, rgba(224, 242, 254, 0.78), rgba(125, 211, 252, 0.35) 55%, rgba(255, 255, 255, 0.42))',
                    }}
                  >
                    <div
                      className="absolute inset-[1.5px]"
                      style={{
                        clipPath: HEX_CLIP,
                        background:
                          'linear-gradient(155deg, rgba(24, 58, 86, 0.62), rgba(9, 22, 38, 0.72))',
                      }}
                    />
                  </div>
                </div>
              );
            }

            if (tile.kind === 'widget') {
              const { app } = tile;
              const isEnabled = selectedApps.includes(app.id);

              return (
                <div
                  key={tile.key}
                  className="absolute"
                  style={{
                    ...shellStyle,
                    opacity: limbFade * (isEnabled ? 0.98 : 0.9),
                    filter: `brightness(${(isEnabled ? 0.9 + shade * 0.18 : 0.75 + shade * 0.3).toFixed(2)})`,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleWidgetClick(app.id)}
                    aria-label={app.title}
                    className="group relative h-full w-full cursor-pointer focus:outline-none"
                    style={{
                      clipPath: HEX_CLIP,
                      background: isEnabled
                        ? 'linear-gradient(145deg, rgba(125, 211, 252, 0.92), rgba(52, 211, 153, 0.8))'
                        : 'rgba(255, 255, 255, 0.32)',
                    }}
                  >
                    <span
                      className="absolute inset-[1.5px] block transition-colors group-hover:brightness-125"
                      style={{
                        clipPath: HEX_CLIP,
                        background: isEnabled
                          ? 'linear-gradient(155deg, rgba(16, 54, 78, 0.72), rgba(8, 26, 40, 0.78))'
                          : 'linear-gradient(155deg, rgba(16, 32, 50, 0.5), rgba(8, 17, 29, 0.62))',
                      }}
                    />
                  </button>
                </div>
              );
            }

            const { filler } = tile;
            const isInHub = filler.badge === 'В хабе';

            return (
              <div
                key={tile.key}
                className="pointer-events-none absolute"
                style={{
                  ...shellStyle,
                  opacity: limbFade * 0.78,
                  filter: `brightness(${(0.72 + shade * 0.3).toFixed(2)})`,
                }}
              >
                <div
                  className="relative h-full w-full"
                  style={{
                    clipPath: HEX_CLIP,
                    background: isInHub
                      ? 'rgba(186, 230, 253, 0.34)'
                      : 'rgba(255, 255, 255, 0.18)',
                  }}
                >
                  <div
                    className="absolute inset-[1.5px]"
                    style={{
                      clipPath: HEX_CLIP,
                      background:
                        'linear-gradient(155deg, rgba(12, 24, 38, 0.34), rgba(7, 14, 24, 0.44))',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* СЛОЙ 2: Отдельный 2D-слой иконок и подписей строго поверх 3D-сцены */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ zIndex: 10 }}
        >
          {visibleTiles.map(({ tile, n, screenX, screenY, labelFade }) => {
            if (labelFade <= 0.02) return null;

            const labelScale = clamp(0.7 + Math.max(0, n[2]) * 0.3, 0.7, 1);
            const labelStyle = {
              width: hexW * 0.86,
              left: '50%',
              top: '50%',
              transform: `translate(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px) translate(-50%, -50%) scale(${labelScale.toFixed(3)})`,
              opacity: labelFade,
              zIndex: Math.round((n[2] + 1) * 50),
            };

            if (tile.kind === 'brand') {
              return (
                <div
                  key={`label-${tile.key}`}
                  className="pointer-events-none absolute flex flex-col items-center justify-center gap-1"
                  style={labelStyle}
                >
                  <NexusLogo size={logoSize} animated={animated} />
                  <span
                    className="font-bold tracking-[0.26em] text-white drop-shadow"
                    style={{ fontSize: `${Math.max(9, Math.round(hexW * 0.068))}px` }}
                  >
                    NEXUS
                  </span>
                </div>
              );
            }

            if (tile.kind === 'widget') {
              const { app } = tile;
              const Icon = app.icon;
              const isEnabled = selectedApps.includes(app.id);

              return (
                <div
                  key={`label-${tile.key}`}
                  className="pointer-events-none absolute flex flex-col items-center justify-center gap-1.5 text-center"
                  style={labelStyle}
                >
                  <span
                    className={`flex items-center justify-center rounded-xl ${
                      isEnabled
                        ? `bg-gradient-to-br ${app.accent} text-white shadow-lg`
                        : 'bg-white/16 text-white shadow'
                    }`}
                    style={{ width: iconBoxSize, height: iconBoxSize }}
                  >
                    <Icon style={{ width: iconGlyphSize, height: iconGlyphSize }} />
                  </span>

                  <span
                    className="font-semibold leading-tight text-white line-clamp-2 drop-shadow"
                    style={{ fontSize: `${Math.max(9, Math.round(hexW * 0.068))}px` }}
                  >
                    {app.title}
                  </span>

                  <span
                    className="flex items-center gap-1 font-medium drop-shadow"
                    style={{ fontSize: `${Math.max(8, Math.round(hexW * 0.056))}px` }}
                  >
                    {isEnabled ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-300 stroke-[3]" />
                        <span className="text-emerald-200">Выбрано</span>
                      </>
                    ) : (
                      <span className="text-sky-100/90">Выбрать</span>
                    )}
                  </span>
                </div>
              );
            }

            const { filler } = tile;
            const FillerIcon = filler.icon;
            const isInHub = filler.badge === 'В хабе';

            return (
              <div
                key={`label-${tile.key}`}
                className="pointer-events-none absolute flex flex-col items-center justify-center gap-1 px-2 text-center"
                style={{ ...labelStyle, opacity: labelFade * 0.78 }}
              >
                <FillerIcon
                  className="text-white/75 drop-shadow"
                  style={{ width: iconGlyphSize, height: iconGlyphSize }}
                />
                <span
                  className="font-medium leading-tight text-white/85 line-clamp-1 drop-shadow"
                  style={{ fontSize: `${Math.max(8, Math.round(hexW * 0.062))}px` }}
                >
                  {filler.title}
                </span>
                <span
                  className={`font-medium drop-shadow ${
                    isInHub ? 'text-sky-200/80' : 'text-slate-200/65'
                  }`}
                  style={{ fontSize: `${Math.max(7, Math.round(hexW * 0.05))}px` }}
                >
                  {filler.badge}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Верхняя стеклянная панель: название и масштаб */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-wrap items-center justify-between gap-2.5 px-4 pt-4 sm:px-7 sm:pt-5">
        <div className="pointer-events-auto rounded-2xl border border-white/20 bg-slate-950/38 px-3.5 py-2 backdrop-blur-xl shadow-lg">
          <div className="text-sm sm:text-base font-bold tracking-[0.22em] text-white leading-none">
            NEXUS
          </div>
          <p className="mt-1 text-[11px] text-slate-100/85">
            Вращайте стеклянную сферу • выберите виджеты для хаба
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {/* Индикаторы слайд-шоу пейзажей */}
          {SLIDESHOW_IMAGES.length > 1 && (
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-slate-950/38 px-2.5 py-2 backdrop-blur-xl">
              {SLIDESHOW_IMAGES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (idx === slideIndex) return;
                    setSlideIndex(idx);
                  }}
                  aria-label={`Пейзаж ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === slideIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
          )}

          <div className="inline-flex items-center rounded-xl border border-white/20 bg-slate-950/38 p-1 backdrop-blur-xl shadow-lg">
            <button
              type="button"
              onClick={() => adjustZoom(targetZoomRef.current - 0.14)}
              title="Отдалить сферу"
              aria-label="Отдалить"
              className="rounded-lg p-1.5 text-white/90 transition hover:bg-white/15"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(zoom > 0.8 ? MIN_ZOOM : DEFAULT_ZOOM)}
              title="Переключить масштаб"
              className="min-w-12 rounded-lg px-2 py-1 font-mono text-[11px] font-medium text-white transition hover:bg-white/15"
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(targetZoomRef.current + 0.14)}
              title="Приблизить сферу"
              aria-label="Приблизить"
              className="rounded-lg p-1.5 text-white/90 transition hover:bg-white/15"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Нижняя стеклянная панель: без тарифов и лимитов */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 mx-auto w-full max-w-xl px-4 pb-4 sm:pb-6">
        <div className="pointer-events-auto flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-white/22 bg-slate-950/42 px-4 py-3 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.1] px-3 py-1.5 font-mono text-sm font-bold text-white">
              <Sparkles className="w-3.5 h-3.5 text-sky-200" />
              <span>{selectedApps.length}</span>
            </div>
            <p className="text-xs leading-snug text-white/90">
              Выбрано виджетов для рабочего хаба
            </p>
          </div>

          <button
            type="button"
            onClick={onEnterHub}
            className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 rounded-xl bg-sky-600/90 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-950/40 transition hover:bg-sky-500 active:scale-[0.98]"
          >
            Открыть хаб
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default memo(HexGlobeSelector);
