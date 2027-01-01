import { Bookmark, Check, Sliders, X } from 'lucide-react';
import { LANDSCAPES } from '../config/landscapes';

function SliderRow({ label, value, min, max, unit, onChange }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-200">{label}</span>
        <span className="rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-sky-200">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="nexus-slider w-full cursor-pointer"
      />
    </div>
  );
}

export default function SettingsDrawer({
  open,
  onClose,
  settings,
  onUpdate,
  presetsEnabled = false,
  onTogglePresets,
}) {
  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity"
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Настройки фона NEXUS"
        className={`nexus-safe-drawer fixed top-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-white/12 bg-slate-950/88 text-slate-100 shadow-2xl backdrop-blur-2xl transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-300/25 bg-sky-500/12 text-sky-200">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold leading-tight text-white">
                Настройки фона
              </h2>
              <p className="text-[11px] text-slate-400">
                Выбор пейзажа и прозрачность стекла
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="nexus-scroll flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Выбор пейзажа */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Задний фон
              </span>
              <span className="text-[11px] text-slate-400">
                Режим: {settings.timeMode === 'day' ? 'День' : 'Ночь'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {LANDSCAPES.map((landscape) => {
                const selected = settings.landscapeId === landscape.id;
                const variant =
                  landscape.variants[settings.timeMode] || landscape.variants.night;
                const previewStyle = variant.image
                  ? {
                      backgroundImage: `url("${variant.image}")`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      backgroundColor: variant.base,
                    }
                  : { background: variant.swatch };

                return (
                  <button
                    key={landscape.id}
                    type="button"
                    onClick={() => onUpdate({ landscapeId: landscape.id })}
                    className={`group flex items-center gap-3 rounded-2xl border p-2.5 text-left transition ${
                      selected
                        ? 'border-sky-300/60 bg-white/[0.08] ring-1 ring-sky-300/25'
                        : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div
                      className="h-14 w-24 shrink-0 rounded-xl border border-white/10 shadow-inner transition-transform duration-300 group-hover:scale-[1.03]"
                      style={previewStyle}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-white">
                        {landscape.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {landscape.subtitle}
                      </div>
                    </div>
                    <span
                      className={`mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                        selected
                          ? 'border-sky-300 bg-sky-300 text-slate-950'
                          : 'border-white/20 text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Яркость, затемнение и прозрачность карточек */}
          <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <SliderRow
              label="Яркость фона"
              value={settings.brightness}
              min={45}
              max={125}
              unit="%"
              onChange={(brightness) => onUpdate({ brightness })}
            />
            <SliderRow
              label="Затемнение и дымка"
              value={settings.dimming}
              min={0}
              max={75}
              unit="%"
              onChange={(dimming) => onUpdate({ dimming })}
            />
            <SliderRow
              label="Прозрачность карточек"
              value={settings.cardOpacity}
              min={25}
              max={92}
              unit="%"
              onChange={(cardOpacity) => onUpdate({ cardOpacity })}
            />
          </section>

          {/* Плагин «Пресеты» */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/12 text-emerald-300">
                  <Bookmark className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">Пресеты</div>
                  <p className="text-[11px] leading-snug text-slate-400">
                    Панель пользовательских наборов виджетов под навбаром
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={presetsEnabled}
                aria-label="Включить панель пресетов"
                onClick={() => onTogglePresets?.(!presetsEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                  presetsEnabled
                    ? 'border-emerald-300/60 bg-emerald-500/80'
                    : 'border-white/15 bg-white/10'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    presetsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </section>

          <p className="text-[11px] leading-relaxed text-slate-400">
            День и ночь переключаются отдельной кнопкой в верхней панели.
          </p>
        </div>
      </aside>
    </>
  );
}
