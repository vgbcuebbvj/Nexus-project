import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, Plus, X } from 'lucide-react';

/**
 * Конструктор пользовательского пресета:
 * 1) Выбор виджетов и сервисов из каталога с краткой инструкцией.
 * 2) По клику «Добавить» плавно снизу вверх выезжает поле названия с автофокусом.
 *    Подтверждение по кнопке или Enter, отмена по Esc или клику вне.
 */
export default function PresetBuilderModal({
  open,
  apps,
  initialSelectedApps = [],
  onClose,
  onCreatePreset,
}) {
  const [selectedIds, setSelectedIds] = useState(initialSelectedApps);
  const [nameStepOpen, setNameStepOpen] = useState(false);
  const [presetName, setPresetName] = useState('');

  const nameInputRef = useRef(null);
  const namePanelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (nameStepOpen) {
          setNameStepOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nameStepOpen, onClose, open]);

  // Автофокус на инпут названия после плавного выезда снизу вверх
  useEffect(() => {
    if (!nameStepOpen) return undefined;
    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 90);
    return () => clearTimeout(timer);
  }, [nameStepOpen]);

  // Закрытие инпута названия при клике вне нижней панели (внутри модалки)
  useEffect(() => {
    if (!nameStepOpen) return undefined;
    const onOutside = (e) => {
      if (namePanelRef.current && !namePanelRef.current.contains(e.target)) {
        setNameStepOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [nameStepOpen]);

  if (!open) return null;

  const toggleId = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleConfirmCreate = (e) => {
    e.preventDefault();
    const cleanName = presetName.trim();
    if (!cleanName || selectedIds.length === 0) return;
    onCreatePreset({ label: cleanName, apps: selectedIds });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Конструктор пресета"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-950/92 text-slate-100 shadow-2xl shadow-black/70 backdrop-blur-2xl">
        {/* Шапка конструктора */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-lg">
              <BookmarkPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white">
                Новый пресет
              </h2>
              <p className="text-xs text-slate-400">
                Шаг 1: отметьте нужные виджеты и сервисы. Шаг 2: нажмите «Добавить» и введите название.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть конструктор пресета"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Быстрые действия над списком */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-5 py-2.5 text-xs shrink-0">
          <span className="text-slate-300">
            Выбрано: <strong className="font-mono text-sky-300">{selectedIds.length}</strong> из {apps.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(apps.map((a) => a.id))}
              className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/[0.12]"
            >
              Выбрать все
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/[0.12]"
            >
              Снять все
            </button>
          </div>
        </div>

        {/* Сетка виджетов и программ/сервисов */}
        <div className="nexus-scroll grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto px-5 py-4 sm:grid-cols-2">
          {apps.map((app) => {
            const Icon = app.icon;
            const checked = selectedIds.includes(app.id);
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => toggleId(app.id)}
                className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition ${
                  checked
                    ? 'border-sky-300/50 bg-sky-500/15 ring-1 ring-sky-400/25'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow ${app.accent}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-white">
                      {app.title}
                    </span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                        checked
                          ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                          : 'border-white/25 text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
                    {app.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Подвал с кнопкой «Добавить» и плавно выезжающим снизу вверх инпутом названия */}
        <div className="relative border-t border-white/10 bg-black/25 px-5 py-3.5 shrink-0">
          {!nameStepOpen ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Текущие размеры карточек в сетке также сохранятся в пресете.
              </span>
              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.12]"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => setNameStepOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-sky-950/40 transition hover:bg-sky-500 disabled:opacity-45"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Добавить
                </button>
              </div>
            </div>
          ) : (
            <form
              ref={namePanelRef}
              onSubmit={handleConfirmCreate}
              className="nexus-slide-up flex flex-col gap-2.5 sm:flex-row sm:items-center"
            >
              <input
                ref={nameInputRef}
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Введите название пресета (например, Утро)..."
                className="flex-1 min-w-0 rounded-xl border border-sky-400/50 bg-black/45 px-3.5 py-2 text-sm text-white placeholder-slate-400 outline-none focus:border-sky-300"
              />
              <div className="flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setNameStepOpen(false)}
                  className="rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs font-medium text-slate-300 transition hover:text-white"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={!presetName.trim() || selectedIds.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-45"
                >
                  <Check className="w-3.5 h-3.5" />
                  Сохранить
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
