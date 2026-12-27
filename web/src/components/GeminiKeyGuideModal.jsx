import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ExternalLink,
  KeyRound,
  Sparkles,
  X,
} from 'lucide-react';

const AI_STUDIO_URL = 'https://aistudio.google.com/app/apikey';

function Step1Illustration() {
  return (
    <svg
      viewBox="0 0 280 156"
      className="h-full w-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s1-bg" x1="0" y1="0" x2="280" y2="156">
          <stop offset="0%" stopColor="#0f2538" />
          <stop offset="100%" stopColor="#091322" />
        </linearGradient>
        <linearGradient id="s1-glow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fb923c" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <rect width="280" height="156" rx="14" fill="url(#s1-bg)" />
      <circle cx="220" cy="36" r="64" fill="url(#s1-glow)" />

      {/* Окно браузера */}
      <rect x="20" y="20" width="240" height="116" rx="10" fill="#0b1626" stroke="rgba(186,230,253,0.22)" />
      <rect x="20" y="20" width="240" height="24" rx="10" fill="rgba(255,255,255,0.05)" />
      <circle cx="34" cy="32" r="3" fill="#f87171" fillOpacity="0.85" />
      <circle cx="44" cy="32" r="3" fill="#fbbf24" fillOpacity="0.85" />
      <circle cx="54" cy="32" r="3" fill="#34d399" fillOpacity="0.85" />

      {/* Адресная строка с подсветкой */}
      <rect x="66" y="26" width="180" height="12" rx="6" fill="#050b14" stroke="#fb923c" strokeOpacity="0.7" />
      <text x="74" y="34.5" fill="#fed7aa" fontSize="7" fontFamily="monospace">
        aistudio.google.com/app/apikey
      </text>

      {/* Карточка Google AI Studio */}
      <rect x="38" y="58" width="204" height="62" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)" />
      <path d="M58 89 L64 78 L70 89 L64 100 Z" fill="#38bdf8" />
      <circle cx="64" cy="89" r="3.5" fill="#e0f2fe" />
      <text x="80" y="83" fill="#ffffff" fontSize="11" fontWeight="700" fontFamily="sans-serif">
        Google AI Studio
      </text>
      <text x="80" y="96" fill="#94a3b8" fontSize="7.5" fontFamily="sans-serif">
        Официальная панель Gemini API
      </text>

      {/* Кнопка перехода */}
      <rect x="186" y="79" width="44" height="20" rx="10" fill="#f97316" />
      <text x="196" y="91.5" fill="#0b1220" fontSize="7.5" fontWeight="700" fontFamily="sans-serif">
        Open ↗
      </text>

      {/* Декоративный курсор */}
      <path
        d="M214 96 L214 114 L219 109 L224 116 L227 114 L222 107 L228 106 Z"
        fill="#fff7ed"
        stroke="#0b1220"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function Step2Illustration() {
  return (
    <svg
      viewBox="0 0 280 156"
      className="h-full w-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s2-bg" x1="0" y1="0" x2="280" y2="156">
          <stop offset="0%" stopColor="#122136" />
          <stop offset="100%" stopColor="#09111f" />
        </linearGradient>
        <radialGradient id="s2-glow" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#09111f" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="280" height="156" rx="14" fill="url(#s2-bg)" />
      <rect width="280" height="156" rx="14" fill="url(#s2-glow)" />

      {/* Карточка авторизации */}
      <rect x="46" y="18" width="188" height="120" rx="12" fill="#0b1626" stroke="rgba(186,230,253,0.22)" />

      {/* Аватар пользователя */}
      <circle cx="140" cy="48" r="16" fill="rgba(56,189,248,0.16)" stroke="rgba(125,211,252,0.55)" />
      <circle cx="140" cy="44" r="5.5" fill="#bae6fd" />
      <path d="M129 58 C131 51, 149 51, 151 58" fill="#7dd3fc" />

      <text x="140" y="79" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
        Вход в аккаунт Google
      </text>
      <text x="140" y="91" textAnchor="middle" fill="#94a3b8" fontSize="7.2" fontFamily="sans-serif">
        Бесплатный тариф доступен сразу
      </text>

      {/* Кнопка Continue with Google */}
      <rect x="66" y="102" width="148" height="24" rx="8" fill="#f8fafc" />
      <circle cx="84" cy="114" r="7" fill="#e2e8f0" />
      <text x="84" y="117.5" textAnchor="middle" fill="#2563eb" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">
        G
      </text>
      <text x="149" y="117" textAnchor="middle" fill="#0f172a" fontSize="8.5" fontWeight="700" fontFamily="sans-serif">
        Войти через Google
      </text>

      {/* Зелёная галочка подтверждения */}
      <circle cx="226" cy="28" r="11" fill="#10b981" stroke="#0b1220" strokeWidth="2" />
      <path d="M221 28 L224.5 31.5 L231.5 24.5" stroke="#052e16" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Step3Illustration() {
  return (
    <svg
      viewBox="0 0 280 156"
      className="h-full w-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s3-bg" x1="0" y1="0" x2="280" y2="156">
          <stop offset="0%" stopColor="#1b1c2e" />
          <stop offset="100%" stopColor="#091322" />
        </linearGradient>
        <radialGradient id="s3-glow" cx="72%" cy="35%" r="55%">
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#091322" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="280" height="156" rx="14" fill="url(#s3-bg)" />
      <rect width="280" height="156" rx="14" fill="url(#s3-glow)" />

      {/* Кнопка Create API key */}
      <rect x="28" y="20" width="96" height="22" rx="7" fill="#f97316" />
      <text x="76" y="34" textAnchor="middle" fill="#0b1220" fontSize="8" fontWeight="700" fontFamily="sans-serif">
        + Create API key
      </text>

      {/* Поле со сгенерированным ключом */}
      <rect x="28" y="52" width="224" height="32" rx="8" fill="#060d18" stroke="rgba(251,191,36,0.55)" />
      <circle cx="44" cy="68" r="5" stroke="#fbbf24" strokeWidth="1.6" />
      <path d="M48 68 H56 M53 68 V71" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round" />
      <text x="64" y="71" fill="#fde68a" fontSize="8.5" fontFamily="monospace">
        AIzaSy••••••7xK9
      </text>
      <rect x="200" y="59" width="44" height="18" rx="5" fill="rgba(251,146,60,0.22)" stroke="rgba(251,146,60,0.5)" />
      <text x="222" y="70.5" textAnchor="middle" fill="#fed7aa" fontSize="7" fontWeight="700" fontFamily="sans-serif">
        Copy
      </text>

      {/* Стрелка вниз к виджету NEXUS */}
      <path d="M140 88 V100 M135 96 L140 101 L145 96" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Поле вставки в NEXUS */}
      <rect x="28" y="106" width="224" height="32" rx="8" fill="rgba(14,165,233,0.12)" stroke="rgba(56,189,248,0.55)" />
      <text x="40" y="125" fill="#bae6fd" fontSize="8" fontFamily="sans-serif">
        Вставьте ключ в поле NEXUS
      </text>
      <rect x="188" y="113" width="56" height="18" rx="5" fill="#0284c7" />
      <text x="216" y="124.5" textAnchor="middle" fill="#ffffff" fontSize="7.2" fontWeight="700" fontFamily="sans-serif">
        Сохранить
      </text>
    </svg>
  );
}

const STEPS = [
  {
    num: '1',
    title: 'Перейдите на сайт',
    desc: 'Откройте официальную страницу ключей Google AI Studio.',
    Illustration: Step1Illustration,
  },
  {
    num: '2',
    title: 'Авторизуйтесь',
    desc: 'Войдите в свой обычный аккаунт Google — ключ создаётся бесплатно.',
    Illustration: Step2Illustration,
  },
  {
    num: '3',
    title: 'Скопируйте и вставьте',
    desc: 'Нажмите «Create API key», скопируйте строку AIza... и вставьте сюда.',
    Illustration: Step3Illustration,
  },
];

export default function GeminiKeyGuideModal({
  open,
  onClose,
  hasEnvKey = false,
  onSaveKey,
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [savedOk, setSavedOk] = useState(false);

  // Плавное появление снизу вверх и закрытие вниз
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
        setSavedOk(false);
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

  const handleSubmitKey = (e) => {
    e.preventDefault();
    const cleaned = keyDraft.trim();
    if (!cleaned || !onSaveKey) return;
    onSaveKey(cleaned);
    setKeyDraft('');
    setSavedOk(true);
    setTimeout(() => {
      setSavedOk(false);
      onClose();
    }, 900);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemini-guide-title"
    >
      {/* Затемнение фона */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-400 ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      />

      {/* Стеклянная панель-инструкция по центру экрана, плавно выезжающая снизу вверх */}
      <div
        className={`relative z-10 w-full max-w-4xl overflow-hidden rounded-3xl border border-amber-300/25 bg-slate-950/92 text-slate-100 shadow-2xl shadow-black/70 backdrop-blur-2xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible
            ? 'translate-y-0 scale-100 opacity-100'
            : 'translate-y-20 scale-[0.96] opacity-0'
        }`}
      >
        {/* Лёгкое оранжевое верхнее свечение */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(251, 146, 60, 0.85), rgba(253, 186, 116, 0.65), transparent)',
          }}
          aria-hidden="true"
        />

        {/* Заголовок */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/25 to-orange-600/20 text-amber-300 shadow-lg shadow-orange-950/40">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="gemini-guide-title"
                className="text-base sm:text-lg font-bold text-white leading-tight"
              >
                Как получить ключ Gemini API за 1 минуту
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                3 простых шага — бесплатно через обычный аккаунт Google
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

        {/* 3 стильных шага с картинками */}
        <div className="nexus-scroll max-h-[75vh] overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STEPS.map(({ num, title, desc, Illustration }) => (
              <div
                key={num}
                className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition hover:border-amber-300/30 hover:bg-white/[0.05]"
              >
                <div className="aspect-[280/156] w-full overflow-hidden rounded-xl border border-white/10 bg-black/40 shadow-inner">
                  <Illustration />
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-xs font-bold text-slate-950 shadow">
                    {num}
                  </span>
                  <h3 className="text-sm font-semibold text-white">{title}</h3>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-300/85">
                  {desc}
                </p>

                {num === '1' && (
                  <a
                    href={AI_STUDIO_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-orange-950/40 transition hover:brightness-110"
                  >
                    Открыть Google AI Studio
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* Быстрая вставка ключа прямо внутри инструкции */}
          <div className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-4">
            {hasEnvKey ? (
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  Ключ уже подключён через <code className="font-mono text-emerald-200">web/.env.local</code> — можно сразу пользоваться ИИ-ассистентом.
                </span>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitKey}
                className="flex flex-col sm:flex-row sm:items-center gap-2.5"
              >
                <div className="flex items-center gap-2 text-xs text-amber-100/90 shrink-0">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span className="font-medium">Уже скопировали ключ?</span>
                </div>
                <div className="flex flex-1 gap-2">
                  <input
                    type="password"
                    value={keyDraft}
                    onChange={(e) => setKeyDraft(e.target.value)}
                    placeholder="Вставьте AIza... сюда"
                    className="flex-1 min-w-0 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={!keyDraft.trim() || savedOk}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                      savedOk
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-sky-600 text-white hover:bg-sky-500'
                    }`}
                  >
                    {savedOk ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Сохранено
                      </>
                    ) : (
                      'Сохранить'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
