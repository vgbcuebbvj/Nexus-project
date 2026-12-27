import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

const SNIPPETS = {
  Git: [
    { cmd: 'git status', desc: 'Статус изменённых файлов' },
    { cmd: 'git add . && git commit -m "update"', desc: 'Сохранить все изменения' },
    { cmd: 'git checkout -b feature/name', desc: 'Создать и переключить ветку' },
    { cmd: 'git pull --rebase origin main', desc: 'Подтянуть изменения без лишних merge' },
    { cmd: 'git log --oneline -n 10', desc: 'Короткая история последних коммитов' },
  ],
  npm: [
    { cmd: 'npm run dev', desc: 'Запустить локальный dev-сервер' },
    { cmd: 'npm run build', desc: 'Собрать продакшн-версию проекта' },
    { cmd: 'npm run lint', desc: 'Проверить код линтером' },
    { cmd: 'npm --prefix web install pkg', desc: 'Установить пакет внутрь web/' },
    { cmd: 'npm outdated', desc: 'Показать устаревшие зависимости' },
  ],
  SQL: [
    { cmd: 'SELECT * FROM workspace_notes ORDER BY created_at DESC;', desc: 'Получить все заметки' },
    { cmd: "INSERT INTO workspace_notes (workspace_key, text, done) VALUES ('default', 'Новая задача', false);", desc: 'Добавить заметку' },
    { cmd: "UPDATE workspace_notes SET done = true WHERE id = 1;", desc: 'Отметить заметку выполненной' },
    { cmd: 'SELECT * FROM workspace_settings;', desc: 'Посмотреть сохранённые настройки' },
    { cmd: 'DELETE FROM workspace_notes WHERE done = true;', desc: 'Удалить выполненные заметки' },
  ],
};

const CATEGORIES = Object.keys(SNIPPETS);

export default function SnippetsWidget({ dark = true }) {
  const [category, setCategory] = useState('Git');
  const [copiedCmd, setCopiedCmd] = useState(null);

  const handleCopy = async (cmd) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      setTimeout(() => setCopiedCmd((prev) => (prev === cmd ? null : prev)), 1500);
    } catch {
      // Clipboard API might be unavailable
    }
  };

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Terminal className={`w-4 h-4 ${dark ? 'text-sky-400' : 'text-sky-600'}`} />
          <div>
            <h2 className={`text-lg font-semibold leading-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
              Шпаргалка
            </h2>
            <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              Команды Git, npm и SQL
            </p>
          </div>
        </div>

        <div
          className={`inline-flex rounded-xl border p-0.5 ${
            dark ? 'border-white/10 bg-black/30' : 'border-slate-300 bg-slate-200/70'
          }`}
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                category === cat
                  ? dark
                    ? 'bg-white/15 text-white'
                    : 'bg-white text-slate-900 shadow-sm'
                  : dark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="nexus-scroll space-y-2 overflow-y-auto max-h-60 pr-1">
        {SNIPPETS[category].map((item) => {
          const isCopied = copiedCmd === item.cmd;
          return (
            <div
              key={item.cmd}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                dark
                  ? 'border-white/5 bg-white/5 hover:bg-white/10'
                  : 'border-slate-200 bg-slate-100/80 hover:bg-slate-200/70'
              }`}
            >
              <div className="min-w-0 flex-1">
                <code
                  className={`block truncate font-mono text-xs ${
                    dark ? 'text-sky-300' : 'text-sky-800'
                  }`}
                >
                  {item.cmd}
                </code>
                <span className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {item.desc}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(item.cmd)}
                title="Скопировать команду"
                className={`shrink-0 rounded-lg border p-1.5 transition ${
                  dark
                    ? 'border-white/10 bg-black/25 text-slate-300 hover:text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                {isCopied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
