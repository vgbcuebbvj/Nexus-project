import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Music2,
  Plus,
  X,
} from 'lucide-react';

const PROVIDER_META = {
  yandex: {
    name: 'Яндекс Музыки',
    url: 'https://music.yandex.ru',
    buttonLabel: 'Открыть Яндекс Музыку',
    optionLabel: 'HTML-код',
    accentHex: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.28)',
    borderGlow: 'border-amber-300/25',
    badgeClass: 'from-amber-400 to-orange-500 text-slate-950',
    iconWrapClass:
      'border-amber-400/40 bg-gradient-to-br from-amber-500/25 to-orange-500/20 text-amber-300',
    ctaClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    topLine:
      'linear-gradient(90deg, transparent, rgba(251, 191, 36, 0.85), rgba(249, 115, 22, 0.6), transparent)',
    placeholder: 'Вставьте <iframe src="https://music.yandex.ru/iframe/...">...',
  },
  spotify: {
    name: 'Spotify',
    url: 'https://open.spotify.com',
    buttonLabel: 'Открыть Spotify',
    optionLabel: 'Встроить / Embed',
    accentHex: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.28)',
    borderGlow: 'border-emerald-300/25',
    badgeClass: 'from-emerald-400 to-teal-500 text-slate-950',
    iconWrapClass:
      'border-emerald-400/40 bg-gradient-to-br from-emerald-500/25 to-teal-500/20 text-emerald-300',
    ctaClass: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    topLine:
      'linear-gradient(90deg, transparent, rgba(52, 211, 153, 0.85), rgba(45, 212, 191, 0.6), transparent)',
    placeholder: 'Вставьте <iframe> или ссылку open.spotify.com/...',
  },
};

function Step1Playlist({ accentHex, accentSoft }) {
  return (
    <svg viewBox="0 0 240 138" className="h-full w-full" fill="none" aria-hidden="true">
      <rect width="240" height="138" rx="12" fill="#0b1626" />
      <circle cx="195" cy="24" r="56" fill={accentSoft} opacity="0.45" />
      {/* Карточки плейлистов */}
      <rect x="18" y="20" width="60" height="98" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)" />
      <rect x="26" y="28" width="44" height="40" rx="6" fill="rgba(148,163,184,0.22)" />
      <rect x="26" y="76" width="38" height="6" rx="3" fill="rgba(255,255,255,0.22)" />
      <rect x="26" y="87" width="26" height="5" rx="2.5" fill="rgba(148,163,184,0.3)" />

      {/* Выбранный плейлист */}
      <rect x="88" y="16" width="64" height="106" rx="9" fill="#0e1e33" stroke={accentHex} strokeWidth="1.8" />
      <rect x="96" y="24" width="48" height="46" rx="7" fill={accentSoft} />
      <circle cx="120" cy="47" r="11" fill={accentHex} />
      <path d="M117 42 L126 47 L117 52 Z" fill="#0b1220" />
      <rect x="96" y="78" width="44" height="7" rx="3.5" fill="#f8fafc" />
      <rect x="96" y="90" width="30" height="5" rx="2.5" fill="#94a3b8" />
      <circle cx="144" cy="22" r="8" fill="#10b981" stroke="#0b1220" strokeWidth="1.8" />
      <path d="M140.5 22 L143 24.5 L147.5 19.5" stroke="#052e16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      <rect x="162" y="20" width="60" height="98" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)" />
      <rect x="170" y="28" width="44" height="40" rx="6" fill="rgba(148,163,184,0.22)" />
      <rect x="170" y="76" width="36" height="6" rx="3" fill="rgba(255,255,255,0.22)" />
      <rect x="170" y="87" width="24" height="5" rx="2.5" fill="rgba(148,163,184,0.3)" />
    </svg>
  );
}

function Step2Share({ accentHex, accentSoft }) {
  return (
    <svg viewBox="0 0 240 138" className="h-full w-full" fill="none" aria-hidden="true">
      <rect width="240" height="138" rx="12" fill="#0b1626" />
      <circle cx="145" cy="82" r="56" fill={accentSoft} opacity="0.4" />
      {/* Шапка открытого плейлиста */}
      <rect x="18" y="20" width="204" height="98" rx="10" fill="#0e1c30" stroke="rgba(255,255,255,0.12)" />
      <rect x="30" y="34" width="48" height="48" rx="8" fill={accentSoft} stroke={accentHex} strokeOpacity="0.4" />
      <circle cx="54" cy="58" r="10" fill={accentHex} fillOpacity="0.85" />
      <rect x="88" y="38" width="84" height="9" rx="4.5" fill="#f8fafc" />
      <rect x="88" y="53" width="54" height="6" rx="3" fill="#64748b" />

      {/* Кнопка «Поделиться» с подсветкой */}
      <rect x="88" y="72" width="114" height="28" rx="14" fill={accentSoft} stroke={accentHex} strokeWidth="1.6" />
      <circle cx="106" cy="86" r="2.2" fill="#f8fafc" />
      <circle cx="116" cy="81" r="2.2" fill="#f8fafc" />
      <circle cx="116" cy="91" r="2.2" fill="#f8fafc" />
      <path d="M108 85 L114 82 M108 87 L114 90" stroke="#f8fafc" strokeWidth="1.3" />
      <text x="126" y="89.5" fill="#ffffff" fontSize="10" fontWeight="700" fontFamily="sans-serif">
        Поделиться
      </text>

      {/* Курсор */}
      <path
        d="M192 92 L192 110 L197 105 L202 112 L205 110 L200 103 L206 102 Z"
        fill="#fff7ed"
        stroke="#0b1220"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function Step3HtmlCode({ accentHex, accentSoft, optionLabel }) {
  return (
    <svg viewBox="0 0 240 138" className="h-full w-full" fill="none" aria-hidden="true">
      <rect width="240" height="138" rx="12" fill="#0b1626" />
      <circle cx="120" cy="70" r="56" fill={accentSoft} opacity="0.35" />

      {/* Выпадающее меню Share */}
      <rect x="34" y="16" width="172" height="106" rx="11" fill="#0f1e33" stroke="rgba(255,255,255,0.16)" />
      <rect x="46" y="28" width="148" height="22" rx="6" fill="rgba(255,255,255,0.04)" />
      <rect x="58" y="36" width="68" height="6" rx="3" fill="#64748b" />

      {/* Подсвеченный пункт «HTML-код» / «Встроить» */}
      <rect x="44" y="56" width="152" height="30" rx="8" fill={accentSoft} stroke={accentHex} strokeWidth="1.7" />
      <text x="58" y="75" fill={accentHex} fontSize="11" fontWeight="800" fontFamily="monospace">
        {'</>'}
      </text>
      <text x="86" y="74.5" fill="#ffffff" fontSize="10" fontWeight="700" fontFamily="sans-serif">
        {optionLabel}
      </text>

      <rect x="46" y="92" width="148" height="20" rx="6" fill="rgba(255,255,255,0.04)" />
      <rect x="58" y="99" width="54" height="6" rx="3" fill="#475569" />
    </svg>
  );
}

function Step4CopyPaste({ accentHex, accentSoft }) {
  return (
    <svg viewBox="0 0 240 138" className="h-full w-full" fill="none" aria-hidden="true">
      <rect width="240" height="138" rx="12" fill="#0b1626" />
      <circle cx="120" cy="60" r="60" fill={accentSoft} opacity="0.32" />

      {/* Код iframe */}
      <rect x="20" y="18" width="200" height="34" rx="8" fill="#060d18" stroke={accentHex} strokeOpacity="0.65" />
      <text x="30" y="38.5" fill="#e2e8f0" fontSize="8.5" fontFamily="monospace">
        {'<iframe src="https://...">'}
      </text>
      <rect x="172" y="26" width="40" height="18" rx="5" fill={accentSoft} stroke={accentHex} strokeOpacity="0.7" />
      <text x="192" y="38" textAnchor="middle" fill="#ffffff" fontSize="7.2" fontWeight="700" fontFamily="sans-serif">
        Copy
      </text>

      {/* Стрелка вниз */}
      <path d="M120 58 V74 M114 69 L120 75 L126 69" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Поле вставки в NEXUS */}
      <rect x="20" y="82" width="200" height="36" rx="8" fill="rgba(14,165,233,0.12)" stroke="rgba(56,189,248,0.6)" />
      <text x="32" y="103" fill="#bae6fd" fontSize="8.5" fontFamily="sans-serif">
        Поле вставки NEXUS
      </text>
      <rect x="158" y="90" width="54" height="20" rx="6" fill="#0284c7" />
      <text x="185" y="103" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontWeight="700" fontFamily="sans-serif">
        Добавить
      </text>
    </svg>
  );
}

export default function MusicEmbedGuideModal({
  open,
  onClose,
  provider = 'yandex',
  guideSteps,
  onQuickAdd,
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [addedOk, setAddedOk] = useState(false);

  const meta = PROVIDER_META[provider] || PROVIDER_META.yandex;

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let timer = 0;

    if (open) {
      raf1 = requestAnimationFrame(() => {
        setMounted(true);
        raf2 = requestAnimationFrame(() => {
          setVisible(true);
        });
      });
    } else {
      raf1 = requestAnimationFrame(() => {
        setVisible(false);
      });
      timer = setTimeout(() => {
        setMounted(false);
        setAddedOk(false);
        setError('');
      }, 420);
    }

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(timer);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;

  const steps = [
    {
      num: '1',
      title: 'Выберите плейлист',
      desc: guideSteps?.[0] || `Откройте нужный плейлист, альбом или трек в ${meta.name}.`,
      renderArt: () => (
        <Step1Playlist accentHex={meta.accentHex} accentSoft={meta.accentSoft} />
      ),
    },
    {
      num: '2',
      title: 'Нажмите «Поделиться»',
      desc: guideSteps?.[1] || 'Откройте меню «Поделиться» (Share) у выбранного трека или плейлиста.',
      renderArt: () => (
        <Step2Share accentHex={meta.accentHex} accentSoft={meta.accentSoft} />
      ),
    },
    {
      num: '3',
      title: 'Выберите HTML-код',
      desc: guideSteps?.[2] || `Выберите пункт «${meta.optionLabel}» для получения кода встраивания.`,
      renderArt: () => (
        <Step3HtmlCode
          accentHex={meta.accentHex}
          accentSoft={meta.accentSoft}
          optionLabel={meta.optionLabel}
        />
      ),
    },
    {
      num: '4',
      title: 'Скопируйте и вставьте',
      desc: guideSteps?.[3] || 'Скопируйте <iframe> и вставьте его в поле ниже или прямо в виджет.',
      renderArt: () => (
        <Step4CopyPaste accentHex={meta.accentHex} accentSoft={meta.accentSoft} />
      ),
    },
  ];

  const handleQuickSubmit = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !onQuickAdd) return;
    setError('');
    try {
      await onQuickAdd(draft.trim());
      setDraft('');
      setAddedOk(true);
      setTimeout(() => {
        setAddedOk(false);
        onClose();
      }, 850);
    } catch (err) {
      setError(err?.message || 'Неверный формат кода или ссылки.');
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`music-guide-title-${provider}`}
    >
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-400 ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 w-full max-w-5xl overflow-hidden rounded-3xl border bg-slate-950/92 text-slate-100 shadow-2xl shadow-black/70 backdrop-blur-2xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          meta.borderGlow
        } ${
          visible
            ? 'translate-y-0 scale-100 opacity-100'
            : 'translate-y-20 scale-[0.96] opacity-0'
        }`}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{ background: meta.topLine }}
          aria-hidden="true"
        />

        {/* Заголовок */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border shadow-lg ${meta.iconWrapClass}`}
            >
              <Music2 className="w-5 h-5" />
            </div>
            <div>
              <h2
                id={`music-guide-title-${provider}`}
                className="text-base sm:text-lg font-bold text-white leading-tight"
              >
                Как добавить плейлист из {meta.name}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                4 простых шага — безопасный HTML-код &lt;iframe&gt; без лишних скриптов
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть инструкцию"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 визуальных шага */}
        <div className="nexus-scroll max-h-[75vh] overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {steps.map(({ num, title, desc, renderArt }) => (
              <div
                key={num}
                className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition hover:border-white/25 hover:bg-white/[0.05]"
              >
                <div className="aspect-[240/138] w-full overflow-hidden rounded-xl border border-white/10 bg-black/40 shadow-inner">
                  {renderArt()}
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold shadow ${meta.badgeClass}`}
                  >
                    {num}
                  </span>
                  <h3 className="text-xs sm:text-sm font-semibold text-white leading-tight">
                    {title}
                  </h3>
                </div>

                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300/85">
                  {desc}
                </p>

                {num === '1' && (
                  <a
                    href={meta.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${meta.ctaClass}`}
                  >
                    {meta.buttonLabel}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* Быстрая вставка кода прямо из инструкции */}
          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 space-y-2">
            <form
              onSubmit={handleQuickSubmit}
              className="flex flex-col sm:flex-row sm:items-center gap-2.5"
            >
              <span className="shrink-0 text-xs font-medium text-slate-200">
                Уже скопировали код?
              </span>
              <div className="flex flex-1 gap-2">
                <input
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={meta.placeholder}
                  className="flex-1 min-w-0 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || addedOk}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-55 ${
                    addedOk ? 'bg-emerald-500 text-slate-950' : 'bg-sky-600 text-white hover:bg-sky-500'
                  }`}
                >
                  {addedOk ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Добавлено
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Добавить
                    </>
                  )}
                </button>
              </div>
            </form>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-200">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
