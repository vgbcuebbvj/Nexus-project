import { ExternalLink } from 'lucide-react';

const LINKS = [
  { name: 'Telegram', url: 'https://web.telegram.org', bg: 'bg-sky-500', letter: 'TG' },
  { name: 'YouTube', url: 'https://youtube.com', bg: 'bg-red-600', letter: 'YT' },
  { name: 'GitHub', url: 'https://github.com', bg: 'bg-slate-800 ring-1 ring-white/15', letter: 'GH' },
  { name: 'ChatGPT', url: 'https://chatgpt.com', bg: 'bg-emerald-600', letter: 'AI' },
  { name: 'Gemini', url: 'https://gemini.google.com', bg: 'bg-gradient-to-br from-blue-500 to-indigo-600', letter: 'G' },
  { name: 'Supabase', url: 'https://supabase.com/dashboard', bg: 'bg-gradient-to-br from-emerald-500 to-teal-700', letter: 'SB' },
];

export default function QuickLinksWidget({ dark = true }) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className={`text-lg font-semibold ${dark ? 'text-white' : 'text-slate-900'}`}>
            Быстрые ссылки
          </h2>
          <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            Рабочие сервисы в один клик
          </p>
        </div>
        <ExternalLink className={`w-4 h-4 ${dark ? 'text-slate-500' : 'text-slate-400'}`} />
      </div>

      <div className="grid grid-cols-3 gap-4 place-items-center flex-1 py-4">
        {LINKS.map((item) => (
          <a
            key={item.name}
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="group flex flex-col items-center gap-2"
          >
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-bold text-white shadow-lg transition group-hover:scale-110 group-hover:shadow-xl ${item.bg}`}
            >
              {item.letter}
            </div>
            <span
              className={`text-xs font-medium transition ${
                dark
                  ? 'text-slate-300 group-hover:text-white'
                  : 'text-slate-700 group-hover:text-slate-950'
              }`}
            >
              {item.name}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
