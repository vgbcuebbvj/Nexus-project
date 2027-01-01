import { useEffect, useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripHorizontal, Minus, Plus, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  MAX_COL_SPAN,
  MAX_ROW_SPAN,
  MIN_COL_SPAN,
  MIN_ROW_SPAN,
  clampSpan,
} from '../config/presets';
import SnowCap from './SnowCap';

const QUICK_WIDTHS = [1, 2, 3, 4, 6];
const ROW_UNIT_PX = 104;
const ROW_GAP_PX = 18;

export default function SortableWidgetCard({
  id,
  colSpan,
  rowSpan,
  gridColumns = 6,
  gridWidth = 1200,
  showSnowCap = false,
  snowVisible = false,
  onResize,
  onResetSize,
  children,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const [menuOpen, setMenuOpen] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [previewSpan, setPreviewSpan] = useState(null); // { colSpan, rowSpan }
  const [isCompact, setIsCompact] = useState(false);

  const cardElRef = useRef(null);
  const menuRef = useRef(null);

  const setCombinedRef = (node) => {
    setNodeRef(node);
    cardElRef.current = node;
  };

  // Отслеживаем реальную ширину карточки для компактного режима внутри 1–2 колонок
  useEffect(() => {
    const el = cardElRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (typeof w === 'number' && w > 0) {
        setIsCompact(w < 330);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Закрытие меню быстрого выбора ширины при клике снаружи
  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [menuOpen]);

  const effectiveColSpan = clampSpan(
    previewSpan?.colSpan ?? colSpan,
    MIN_COL_SPAN,
    gridColumns,
    Math.min(colSpan, gridColumns),
  );
  const effectiveRowSpan = clampSpan(
    previewSpan?.rowSpan ?? rowSpan,
    MIN_ROW_SPAN,
    MAX_ROW_SPAN,
    rowSpan,
  );

  const startResize = (axis) => (e) => {
    if (gridColumns <= 1 && axis === 'x') return;
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    const startCol = Math.min(colSpan, gridColumns);
    const startRow = rowSpan;

    const colUnitWidth = Math.max(
      110,
      (gridWidth - ROW_GAP_PX * (gridColumns - 1)) / gridColumns,
    );
    const rowUnitStep = ROW_UNIT_PX + ROW_GAP_PX;

    setResizing(true);
    setMenuOpen(false);
    document.body.classList.add('nexus-resizing');
    document.body.dataset.resizeAxis = axis;

    let latest = { colSpan: startCol, rowSpan: startRow };

    const handleMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      let nextCol = startCol;
      let nextRow = startRow;

      if (axis === 'x' || axis === 'xy') {
        const deltaCols = Math.round(dx / (colUnitWidth + ROW_GAP_PX));
        nextCol = clampSpan(startCol + deltaCols, MIN_COL_SPAN, gridColumns, startCol);
      }
      if (axis === 'y' || axis === 'xy') {
        const deltaRows = Math.round(dy / rowUnitStep);
        nextRow = clampSpan(startRow + deltaRows, MIN_ROW_SPAN, MAX_ROW_SPAN, startRow);
      }

      if (nextCol !== latest.colSpan || nextRow !== latest.rowSpan) {
        latest = { colSpan: nextCol, rowSpan: nextRow };
        setPreviewSpan(latest);
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      document.body.classList.remove('nexus-resizing');
      delete document.body.dataset.resizeAxis;

      setResizing(false);
      setPreviewSpan(null);

      // На планшете (3 колонки) не затираем широкое десктопное значение, если оно не менялось
      const finalCol =
        axis === 'y'
          ? colSpan
          : gridColumns === MAX_COL_SPAN
            ? latest.colSpan
            : Math.min(MAX_COL_SPAN, latest.colSpan * (MAX_COL_SPAN / gridColumns));

      if (latest.colSpan !== startCol || latest.rowSpan !== startRow) {
        onResize?.(id, {
          colSpan: clampSpan(Math.round(finalCol), MIN_COL_SPAN, MAX_COL_SPAN, colSpan),
          rowSpan: latest.rowSpan,
        });
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const style =
    gridColumns <= 1
      ? {
          transform: CSS.Translate.toString(transform),
          transition: resizing ? 'none' : transition,
          zIndex: isDragging || resizing || menuOpen ? 40 : undefined,
        }
      : gridColumns === 2
        ? {
            gridColumn: `span ${effectiveColSpan >= 2 ? 2 : 1} / span ${effectiveColSpan >= 2 ? 2 : 1}`,
            transform: CSS.Translate.toString(transform),
            transition: resizing ? 'none' : transition,
            zIndex: isDragging || resizing || menuOpen ? 40 : undefined,
          }
        : {
            gridColumn: `span ${effectiveColSpan} / span ${effectiveColSpan}`,
            gridRow: `span ${effectiveRowSpan} / span ${effectiveRowSpan}`,
            transform: CSS.Translate.toString(transform),
            transition: resizing ? 'none' : transition,
            zIndex: isDragging || resizing || menuOpen ? 40 : undefined,
          };

  return (
    <article
      ref={setCombinedRef}
      style={style}
      data-compact={isCompact ? 'true' : 'false'}
      className={`nexus-glass nexus-glass-card relative flex flex-col min-w-0 ${
        gridColumns >= 3 ? 'h-full' : 'h-auto min-h-0'
      } ${
        isDragging
          ? 'ring-2 ring-sky-400/60 shadow-2xl shadow-sky-950/60 opacity-95 scale-[1.01]'
          : resizing
            ? 'ring-2 ring-sky-300/75 shadow-2xl'
            : ''
      }`}
    >
      {/* Объёмная волнистая снежная шапка (плавно проявляется и затухает) */}
      {showSnowCap && <SnowCap visible={snowVisible} />}

      {/* Верхняя полоса управления карточкой: drag-ручка + быстрый выбор размера */}
      <div className="mb-1.5 -mt-2 flex items-center justify-between gap-2 shrink-0">
        <span className="w-12" aria-hidden="true" />

        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          title="Перетащить карточку"
          aria-label="Перетащить карточку"
          className="inline-flex h-4 w-12 cursor-grab items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-400/80 transition hover:border-sky-300/35 hover:bg-sky-500/15 hover:text-sky-200 active:cursor-grabbing touch-none"
        >
          <GripHorizontal className="w-3.5 h-3.5" />
        </button>

        {/* Кнопка быстрого выбора ширины (1/6..6/6) и сброса размера (скрыта на 1-колоночных телефонах) */}
        <div ref={menuRef} className="relative flex justify-end w-12">
          {gridColumns > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((v) => !v);
              }}
              title="Размер карточки"
              aria-label="Настроить размер карточки"
              className={`inline-flex h-5 items-center gap-0.5 rounded-lg border px-1.5 font-mono text-[10px] font-medium transition ${
                menuOpen
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-400 hover:border-sky-300/35 hover:text-sky-200'
              }`}
            >
              <SlidersHorizontal className="w-2.5 h-2.5" />
              <span>{colSpan}/6</span>
            </button>
          )}

          {menuOpen && (
            <div className="absolute right-0 top-6 z-50 w-48 rounded-2xl border border-white/15 bg-slate-950/92 p-2.5 shadow-2xl backdrop-blur-xl space-y-2.5">
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Ширина (из 6 колонок)
                </span>
                <div className="grid grid-cols-5 gap-1">
                  {QUICK_WIDTHS.map((w) => {
                    const active = colSpan === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          onResize?.(id, { colSpan: w, rowSpan });
                          setMenuOpen(false);
                        }}
                        className={`rounded-lg py-1 font-mono text-[10px] font-semibold transition ${
                          active
                            ? 'bg-sky-500/35 text-white ring-1 ring-sky-300/50'
                            : 'bg-white/[0.06] text-slate-300 hover:bg-white/15 hover:text-white'
                        }`}
                      >
                        {w}/6
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Высота ({rowSpan} юн.)
                </span>
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    disabled={rowSpan <= MIN_ROW_SPAN}
                    onClick={() =>
                      onResize?.(id, {
                        colSpan,
                        rowSpan: clampSpan(rowSpan - 1, MIN_ROW_SPAN, MAX_ROW_SPAN, rowSpan),
                      })
                    }
                    className="flex flex-1 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] py-1 text-slate-200 transition hover:bg-white/15 disabled:opacity-40"
                    aria-label="Уменьшить высоту"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={rowSpan >= MAX_ROW_SPAN}
                    onClick={() =>
                      onResize?.(id, {
                        colSpan,
                        rowSpan: clampSpan(rowSpan + 1, MIN_ROW_SPAN, MAX_ROW_SPAN, rowSpan),
                      })
                    }
                    className="flex flex-1 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] py-1 text-slate-200 transition hover:bg-white/15 disabled:opacity-40"
                    aria-label="Увеличить высоту"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onResetSize?.(id);
                  setMenuOpen(false);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/12 hover:text-white"
              >
                <RotateCcw className="w-3 h-3" />
                Сбросить размер
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Живая подсказка размера при перетаскивании ручек ресайза */}
      {resizing && (
        <div className="pointer-events-none absolute top-3 left-3 z-30 rounded-lg border border-sky-300/45 bg-sky-500/25 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-100 backdrop-blur-md">
          {effectiveColSpan}/{gridColumns} × {effectiveRowSpan}
        </div>
      )}

      {/* Контент виджета с внутренним скроллом при нехватке места */}
      <div className="nexus-scroll flex-1 min-h-0 overflow-y-auto pr-0.5">
        {children}
      </div>

      {/* Ручка ресайза: правый край (ширина по колонкам) */}
      {gridColumns > 1 && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Изменить ширину карточки"
          onPointerDown={startResize('x')}
          className="absolute top-8 bottom-6 -right-1 z-20 w-2.5 cursor-ew-resize touch-none group"
        >
          <span className="mx-auto block h-full w-[3px] rounded-full bg-sky-300/0 transition group-hover:bg-sky-400/55" />
        </div>
      )}

      {/* Ручка ресайза: нижний край (высота вниз, только для Bento-сетки >= 3 колонок) */}
      {gridColumns >= 3 && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Изменить высоту карточки"
          onPointerDown={startResize('y')}
          className="absolute left-8 right-8 -bottom-1 z-20 h-2.5 cursor-ns-resize touch-none group flex items-center"
        >
          <span className="mx-auto block h-[3px] w-14 rounded-full bg-sky-300/0 transition group-hover:bg-sky-400/55" />
        </div>
      )}

      {/* Ручка ресайза: правый нижний угол (ширина + высота, только >= 3 колонок) */}
      {gridColumns >= 3 && (
        <div
          role="presentation"
          aria-label="Изменить размер карточки"
          onPointerDown={startResize('xy')}
          className="absolute right-0.5 bottom-0.5 z-30 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1 touch-none text-slate-400/45 transition hover:text-sky-300"
        >
          <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" aria-hidden="true">
            <path
              d="M11 3L3 11M11 7L7 11"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </article>
  );
}
