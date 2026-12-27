import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Cloud,
  Copy,
  KeyRound,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import GeminiKeyGuideModal from '../components/GeminiKeyGuideModal';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim()?.replace(/\/$/, '') || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
const PROXY_ENDPOINT = SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/gemini-proxy` : '';

const STORAGE_KEY_MODE = 'nexus_ai_mode_v1'; // 'hub' | 'custom'
const STORAGE_KEY_API = 'nexus_gemini_api_key_v1';
const STORAGE_KEY_CHAT = 'nexus_ai_chat_history_v1';
const STORAGE_KEY_GUIDE_SEEN = 'nexus_gemini_guide_seen_v1';

const GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
];

const ATTEMPT_TIMEOUT_MS = 11_000;
const MAX_RETRIES_PER_MODEL = 1;
const RETRY_DELAY_MS = 650;

const QUICK_PROMPTS = [
  {
    label: 'Объясни код',
    prompt: 'Объясни простыми словами, как работает этот код:\n',
  },
  {
    label: 'Составь план',
    prompt: 'Составь короткий пошаговый план на сегодня: ',
  },
  {
    label: 'Сделай заметку',
    prompt: 'Добавь задачу: ',
  },
];

const SYSTEM_INSTRUCTION =
  'Ты компактный встроенный ИИ-ассистент внутри рабочего хаба NEXUS. Отвечай лаконично, структурировано и по делу на русском языке. Для кода используй тройные обратные кавычки с языком, для шагов — короткие списки.';

let messageSeq = 0;

function createMessageId(prefix) {
  messageSeq += 1;
  return `${prefix}-${messageSeq}-${Math.random().toString(36).slice(2, 7)}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadStoredMode() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MODE);
    if (raw === 'custom' || raw === 'hub') return raw;
    // Если пользователь уже сохранил свой ключ, начинаем с него,
    // чтобы не упираться в ещё не задеплоенный Hub AI прокси.
    return localStorage.getItem(STORAGE_KEY_API)?.trim() ? 'custom' : 'hub';
  } catch {
    return 'hub';
  }
}

function saveStoredMode(mode) {
  try {
    localStorage.setItem(STORAGE_KEY_MODE, mode);
  } catch {
    // Ignore storage quota errors
  }
}

function loadStoredApiKey() {
  try {
    return localStorage.getItem(STORAGE_KEY_API)?.trim() || '';
  } catch {
    return '';
  }
}

function saveStoredApiKey(key) {
  try {
    if (key) {
      localStorage.setItem(STORAGE_KEY_API, key);
    } else {
      localStorage.removeItem(STORAGE_KEY_API);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function loadGuideSeen() {
  try {
    return localStorage.getItem(STORAGE_KEY_GUIDE_SEEN) === '1';
  } catch {
    return false;
  }
}

function saveGuideSeen() {
  try {
    localStorage.setItem(STORAGE_KEY_GUIDE_SEEN, '1');
  } catch {
    // Ignore storage quota errors
  }
}

function loadChatHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHAT);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

function saveChatHistory(messages) {
  try {
    localStorage.setItem(STORAGE_KEY_CHAT, JSON.stringify(messages.slice(-30)));
  } catch {
    // Ignore storage quota errors
  }
}

function extractDirectNoteCommand(text) {
  const match = text
    .trim()
    .match(/^(?:добавь|создай|сделай|запиши)\s+(?:задачу|заметку)\s*[:\-—]?\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function formatNoteText(markdown) {
  const clean = markdown
    .replace(/```[\s\S]*?```/g, (block) =>
      block
        .replace(/^```[^\n]*\n?/, '')
        .replace(/```$/, '')
        .trim(),
    )
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > 260 ? `${clean.slice(0, 257)}…` : clean;
}

function mapGeminiError(status, message = '') {
  const details = message ? ` (${message})` : '';
  const lower = message.toLowerCase();
  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api key') ||
    lower.includes('api_key_invalid')
  ) {
    return `HTTP ${status}: неверный API-ключ Gemini${details}`;
  }
  if (
    status === 429 ||
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit')
  ) {
    return `HTTP ${status}: превышен лимит запросов Gemini API${details}`;
  }
  if (status === 503 || status >= 500) {
    return `HTTP ${status}: сервис Gemini временно перегружен или недоступен${details}`;
  }
  return `HTTP ${status}: ${message || 'ошибка запроса к Gemini API'}`;
}

/**
 * Прямой запрос в режиме «Свой ключ» с таймаутом, ретраем при 503/429
 * и fallback по моделям gemini-3.8-flash -> gemini-2.5-flash -> gemini-2.5-flash-lite.
 */
async function callDirectGemini({ apiKey, messages, userPrompt, onStatus }) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('API-ключ Gemini пустой. Укажите корректный ключ.');
  }

  const contents = [
    ...messages
      .filter(
        (m) =>
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim(),
      )
      .slice(-8)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }],
      })),
    {
      role: 'user',
      parts: [{ text: userPrompt.trim() }],
    },
  ];

  const body = JSON.stringify({
    system_instruction: {
      parts: [{ text: SYSTEM_INSTRUCTION }],
    },
    contents,
    generationConfig: {
      temperature: 0.6,
      maxOutputTokens: 1024,
    },
  });

  let lastError = null;

  for (let mIdx = 0; mIdx < GEMINI_MODELS.length; mIdx += 1) {
    const model = GEMINI_MODELS[mIdx];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    if (mIdx > 0) {
      onStatus?.(`Пробуем резервную модель ${model}...`);
    }

    for (let attempt = 0; attempt <= MAX_RETRIES_PER_MODEL; attempt += 1) {
      if (attempt > 0) {
        onStatus?.(`Повторная попытка (${model})...`);
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        const data = await response.json().catch(() => null);

        if (response.ok) {
          const text = data?.candidates?.[0]?.content?.parts
            ?.map((part) => part.text || '')
            .join('')
            .trim();
          if (!text) {
            throw new Error('Gemini вернул пустой ответ. Попробуйте переформулировать запрос.');
          }
          return { text, model };
        }

        const errMsg = data?.error?.message || response.statusText || '';
        console.error('[Gemini Direct API] HTTP error:', model, response.status, data || errMsg);
        lastError = new Error(mapGeminiError(response.status, errMsg));

        const isTransient = response.status === 503 || response.status === 429 || response.status >= 500;
        if (isTransient && attempt < MAX_RETRIES_PER_MODEL) {
          await sleep(RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
        if (response.status === 404 || isTransient) {
          break; // переход к следующей модели из fallback-цепочки
        }
        throw lastError;
      } catch (err) {
        clearTimeout(timeoutId);
        // Не повторяем фатальные HTTP 400/401/403
        if (err === lastError && !/HTTP (429|503|5\d\d|404)/.test(err.message)) {
          throw err;
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          console.error('[Gemini Direct API] Timeout:', model);
          lastError = new Error(`Таймаут ответа от ${model} (${ATTEMPT_TIMEOUT_MS / 1000} с).`);
          if (attempt < MAX_RETRIES_PER_MODEL) {
            await sleep(RETRY_DELAY_MS);
            continue;
          }
          break;
        }
        console.error('[Gemini Direct API] Fetch error:', err);
        lastError = new Error(`Ошибка соединения с Gemini API: ${err?.message || String(err)}`, {
          cause: err,
        });
        if (attempt < MAX_RETRIES_PER_MODEL) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
      }
    }
  }

  throw lastError || new Error('Не удалось получить ответ от Gemini API.');
}

/**
 * Запрос через серверную Supabase Edge Function (gemini-proxy) в режиме «Hub AI».
 * Админский GEMINI_API_KEY хранится только в секретах Supabase и не попадает в браузер.
 */
async function callHubProxy({ messages, userPrompt, onStatus }) {
  if (!isSupabaseConfigured || !PROXY_ENDPOINT) {
    const err = new Error(
      'Hub AI не настроен: в web/.env.local отсутствует VITE_SUPABASE_URL.',
    );
    err.proxyUnavailable = true;
    throw err;
  }

  let accessToken = null;
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      accessToken = data?.session?.access_token || null;
    } catch {
      accessToken = null;
    }
  }

  const headers = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_ANON_KEY,
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const body = JSON.stringify({
    prompt: userPrompt.trim(),
    messages: messages
      .filter(
        (m) =>
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim(),
      )
      .slice(-8)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        text: m.text,
      })),
    systemInstruction: SYSTEM_INSTRUCTION,
  });

  let lastError = null;

  for (let attempt = 0; attempt <= MAX_RETRIES_PER_MODEL; attempt += 1) {
    if (attempt > 0) {
      onStatus?.('Повторный запрос к Hub AI...');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 14_000);

    try {
      const response = await fetch(PROXY_ENDPOINT, {
        method: 'POST',
        headers,
        body,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await response.json().catch(() => null);

      if (response.ok && data?.text) {
        return {
          text: data.text,
          model: data.model || 'hub-ai',
          quota:
            typeof data.remaining === 'number' && typeof data.limit === 'number'
              ? { tier: data.tier || 'guest', remaining: data.remaining, limit: data.limit }
              : null,
        };
      }

      const serverMsg = data?.error || response.statusText || 'Ошибка сервера Hub AI';
      const serverCode = data?.code || '';
      console.error('[Hub AI Proxy] HTTP error:', response.status, data);

      if (response.status === 404 || response.status === 501 || serverCode === 'NOT_CONFIGURED') {
        const err = new Error(
          `Hub AI пока не настроен на сервере (код ${response.status}). Задеплойте Edge Function gemini-proxy с секретом GEMINI_API_KEY или переключитесь на «Свой ключ».`,
        );
        err.proxyUnavailable = true;
        throw err;
      }

      const err = new Error(`HTTP ${response.status}: ${serverMsg}`);
      if (response.status === 429 && serverCode === 'RATE_LIMIT') {
        err.rateLimited = true;
        throw err;
      }

      lastError = err;
      if ((response.status === 503 || response.status >= 500) && attempt < MAX_RETRIES_PER_MODEL) {
        await sleep(RETRY_DELAY_MS * (attempt + 1));
        continue;
      }
      throw err;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err?.proxyUnavailable || err?.rateLimited) throw err;
      if (err instanceof DOMException && err.name === 'AbortError') {
        console.error('[Hub AI Proxy] Timeout');
        lastError = new Error('Таймаут ответа от Hub AI. Попробуйте повторить запрос.');
        if (attempt < MAX_RETRIES_PER_MODEL) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        throw lastError;
      }
      console.error('[Hub AI Proxy] Fetch error:', err);
      const netErr = new Error(
        'Функция Hub AI (gemini-proxy) ещё не задеплоена в Supabase — её preflight-запрос (OPTIONS) не прошёл. Задеплойте функцию через Supabase CLI/Dashboard или переключитесь на «Свой ключ».',
        { cause: err },
      );
      netErr.proxyUnavailable = true;
      throw netErr;
    }
  }

  throw lastError || new Error('Не удалось получить ответ от Hub AI.');
}

function CodeBlock({ code, language, dark }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  return (
    <div
      className={`my-2 overflow-hidden rounded-xl border ${
        dark ? 'border-white/10 bg-black/50' : 'border-slate-300 bg-slate-900'
      }`}
    >
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              Скопировано
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              Копировать
            </>
          )}
        </button>
      </div>
      <pre className="nexus-scroll overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-sky-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text, keyPrefix) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={key} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={key}
          className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-sky-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function renderTextBlocks(segment, keyPrefix, dark) {
  const lines = segment.split('\n');
  const blocks = [];
  let listType = null;
  let listItems = [];

  const flushList = () => {
    if (!listItems.length) return;
    const key = `${keyPrefix}-list-${blocks.length}`;
    if (listType === 'ol') {
      blocks.push(
        <ol key={key} className="my-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `${key}-${i}`)}</li>
          ))}
        </ol>,
      );
    } else {
      blocks.push(
        <ul key={key} className="my-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `${key}-${i}`)}</li>
          ))}
        </ul>,
      );
    }
    listType = null;
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      return;
    }

    const ulMatch = line.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        flushList();
        listType = 'ul';
      }
      listItems.push(ulMatch[1]);
      return;
    }

    const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        flushList();
        listType = 'ol';
      }
      listItems.push(olMatch[1]);
      return;
    }

    flushList();
    blocks.push(
      <p
        key={`${keyPrefix}-p-${idx}`}
        className={`my-1 text-xs leading-relaxed ${
          dark ? 'text-slate-100' : 'text-slate-800'
        }`}
      >
        {renderInline(line, `${keyPrefix}-p-${idx}`)}
      </p>,
    );
  });

  flushList();
  return blocks;
}

function MessageContent({ text, dark }) {
  const regex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  const nodes = [];
  let lastIndex = 0;
  let match = regex.exec(text);
  let blockIdx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      const before = text.slice(lastIndex, match.index);
      nodes.push(...renderTextBlocks(before, `t-${blockIdx}`, dark));
      blockIdx += 1;
    }
    nodes.push(
      <CodeBlock
        key={`code-${blockIdx}`}
        language={match[1]}
        code={match[2].replace(/\n$/, '')}
        dark={dark}
      />,
    );
    blockIdx += 1;
    lastIndex = match.index + match[0].length;
    match = regex.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(...renderTextBlocks(text.slice(lastIndex), `t-${blockIdx}`, dark));
  }

  return <div className="space-y-0.5 break-words">{nodes}</div>;
}

export default function AiAssistantWidget({ dark = true, onAddNote }) {
  const [mode, setMode] = useState(loadStoredMode); // 'hub' | 'custom'
  const [storedKey, setStoredKey] = useState(loadStoredApiKey);
  const [keyDraft, setKeyDraft] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideSeen, setGuideSeen] = useState(loadGuideSeen);

  const [messages, setMessages] = useState(loadChatHistory);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState('Думает...');
  const [error, setError] = useState('');
  const [suggestCustomMode, setSuggestCustomMode] = useState(false);
  const [quota, setQuota] = useState(null);
  const [savedNoteIds, setSavedNoteIds] = useState({});

  const listRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    saveChatHistory(messages);
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    saveStoredMode(nextMode);
    setError('');
    setSuggestCustomMode(false);
  };

  const handleSaveKey = (e) => {
    e.preventDefault();
    const cleaned = keyDraft.trim();
    if (!cleaned) return;
    saveStoredApiKey(cleaned);
    setStoredKey(cleaned);
    setKeyDraft('');
    setError('');
    setSuggestCustomMode(false);
  };

  const handleRemoveStoredKey = () => {
    saveStoredApiKey('');
    setStoredKey('');
  };

  const handleSaveAsNote = (messageId, rawText) => {
    if (!onAddNote) return;
    const noteText = formatNoteText(rawText);
    if (!noteText) return;
    onAddNote(noteText);
    setSavedNoteIds((prev) => ({ ...prev, [messageId]: true }));
  };

  const handleClearChat = () => {
    setMessages([]);
    setSavedNoteIds({});
    setError('');
    setSuggestCustomMode(false);
    saveChatHistory([]);
  };

  const executeAiCall = async (contextMessages, prompt) => {
    setStatusText('Думает...');
    setSuggestCustomMode(false);

    if (mode === 'hub') {
      const result = await callHubProxy({
        messages: contextMessages,
        userPrompt: prompt,
        onStatus: setStatusText,
      });
      if (result.quota) setQuota(result.quota);
      return { text: result.text, model: result.model };
    }

    if (!storedKey) {
      throw new Error('Введите свой API-ключ Gemini, чтобы отправлять запросы напрямую.');
    }

    return callDirectGemini({
      apiKey: storedKey,
      messages: contextMessages,
      userPrompt: prompt,
      onStatus: setStatusText,
    });
  };

  const handleSend = async (forcedText) => {
    const prompt = (forcedText ?? input).trim();
    if (!prompt || loading) return;

    const userMsg = {
      id: createMessageId('u'),
      role: 'user',
      text: prompt,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError('');
    setSuggestCustomMode(false);

    // Прямая команда на добавление задачи/заметки — работает в любом режиме
    const directTask = extractDirectNoteCommand(prompt);
    if (directTask && onAddNote) {
      onAddNote(directTask);
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('a'),
          role: 'assistant',
          text: `Готово! Добавил в **Заметки**:\n- ${directTask}`,
          noteAutoSaved: true,
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const result = await executeAiCall(messages, prompt);
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('a'),
          role: 'assistant',
          text: result.text,
          model: result.model,
        },
      ]);
    } catch (err) {
      setError(err?.message || 'Не удалось получить ответ от нейросети.');
      if (err?.proxyUnavailable || err?.rateLimited) {
        setSuggestCustomMode(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = async () => {
    if (loading) return;

    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return;

    const lastUserPrompt = messages[lastUserIndex].text;
    const contextBefore = messages.slice(0, lastUserIndex);
    const trimmedMessages = messages.slice(0, lastUserIndex + 1);

    setError('');
    setSuggestCustomMode(false);
    setMessages(trimmedMessages);
    setLoading(true);

    try {
      const result = await executeAiCall(contextBefore, lastUserPrompt);
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('a'),
          role: 'assistant',
          text: result.text,
          model: result.model,
        },
      ]);
    } catch (err) {
      setError(err?.message || 'Не удалось получить ответ от нейросети.');
      if (err?.proxyUnavailable || err?.rateLimited) {
        setSuggestCustomMode(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const hasUserMessage = messages.some((m) => m.role === 'user');

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const applyQuickPrompt = (item) => {
    setInput(item.prompt);
    textareaRef.current?.focus();
  };

  const subtitle =
    mode === 'hub'
      ? quota
        ? `Hub AI · осталось ${quota.remaining}/${quota.limit}`
        : 'Hub AI · встроенный Gemini'
      : storedKey
        ? 'Свой ключ Gemini (localStorage)'
        : 'Укажите свой ключ Gemini';

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Заголовок виджета */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h2
              className={`text-lg font-semibold leading-tight ${
                dark ? 'text-white' : 'text-slate-900'
              }`}
            >
              ИИ-ассистент
            </h2>
            <p className={`text-[11px] truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Кнопка инструкции: квадратная, оранжевая до первого открытия, потом синяя */}
          <button
            type="button"
            onClick={() => {
              setGuideOpen(true);
              if (!guideSeen) {
                setGuideSeen(true);
                saveGuideSeen();
              }
            }}
            title="Как получить ключ Gemini API (инструкция)"
            aria-label="Инструкция по получению ключа Gemini"
            className={`rounded-lg border p-1.5 transition-all duration-700 ${
              guideSeen
                ? 'border-sky-400/35 bg-sky-500/15 text-sky-200 shadow-none hover:border-sky-400/55 hover:bg-sky-500/25 hover:text-white'
                : 'nexus-amber-glow border-amber-400/60 bg-gradient-to-br from-amber-500/25 to-orange-500/20 text-amber-200 hover:from-amber-500/35 hover:to-orange-500/30 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleClearChat}
            disabled={messages.length === 0 && !error}
            title="Очистить чат"
            className={`rounded-lg border p-1.5 transition disabled:opacity-40 ${
              dark
                ? 'border-white/10 bg-white/5 text-slate-300 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-400/30'
                : 'border-slate-300 bg-white text-slate-600 hover:text-rose-600'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Переключатель режима: Hub AI / Свой ключ */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/30 p-1">
        <button
          type="button"
          onClick={() => switchMode('hub')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-medium transition ${
            mode === 'hub'
              ? 'bg-sky-500/25 text-white ring-1 ring-sky-400/40'
              : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
          }`}
        >
          <Cloud className="w-3.5 h-3.5" />
          Hub AI
        </button>
        <button
          type="button"
          onClick={() => switchMode('custom')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-medium transition ${
            mode === 'custom'
              ? 'bg-sky-500/25 text-white ring-1 ring-sky-400/40'
              : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          Свой ключ
        </button>
      </div>

      {/* Поле ключа в режиме «Свой ключ» */}
      {mode === 'custom' && (
        <div className="rounded-xl border border-sky-400/20 bg-sky-500/[0.08] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-sky-100/90">
              {storedKey
                ? 'Ключ сохранён локально в браузере'
                : 'Вставьте ваш ключ AIza... (прямой запрос к Gemini)'}
            </span>
            {storedKey && (
              <button
                type="button"
                onClick={handleRemoveStoredKey}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-rose-300 transition hover:bg-rose-500/20"
              >
                <X className="w-3 h-3" />
                Очистить
              </button>
            )}
          </div>
          <form onSubmit={handleSaveKey} className="flex gap-1.5">
            <input
              type="password"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder={storedKey ? 'Заменить ключ AIza...' : 'AIza...'}
              className="flex-1 min-w-0 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={!keyDraft.trim()}
              className="shrink-0 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-sky-500 disabled:opacity-45"
            >
              Сохранить
            </button>
          </form>
        </div>
      )}

      {/* История сообщений */}
      <div
        ref={listRef}
        className="nexus-scroll flex-1 overflow-y-auto min-h-[150px] max-h-60 space-y-2.5 pr-1"
      >
        {messages.length === 0 && !loading ? (
          <div className="flex h-full min-h-[140px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/15 px-4 text-center">
            <Sparkles className="w-5 h-5 text-sky-300/75 mb-2" />
            <p className="text-xs font-medium text-slate-200">
              {mode === 'hub'
                ? 'Работает из коробки через серверный Hub AI'
                : 'Спросите что угодно через ваш ключ Gemini'}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Команда «Добавь задачу: ...» сразу сохраняет её в заметки Supabase
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isLastMessage = idx === messages.length - 1;
            const saved = msg.noteAutoSaved || savedNoteIds[msg.id];
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3 py-2 ${
                    isUser
                      ? 'bg-sky-600/85 text-white text-xs leading-relaxed whitespace-pre-wrap'
                      : dark
                        ? 'border border-white/10 bg-white/[0.06] text-slate-100'
                        : 'border border-slate-200 bg-slate-100 text-slate-900'
                  }`}
                >
                  {isUser ? (
                    msg.text
                  ) : (
                    <MessageContent text={msg.text} dark={dark} />
                  )}
                </div>

                {!isUser && (
                  <div className="mt-1 ml-1 flex flex-wrap items-center gap-1">
                    {onAddNote && (
                      <button
                        type="button"
                        disabled={saved}
                        onClick={() => handleSaveAsNote(msg.id, msg.text)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-medium transition ${
                          saved
                            ? 'text-emerald-300'
                            : 'text-slate-400 hover:bg-white/10 hover:text-sky-200'
                        }`}
                      >
                        {saved ? (
                          <>
                            <Check className="w-3 h-3" />
                            Сохранено в заметки
                          </>
                        ) : (
                          <>
                            <StickyNote className="w-3 h-3" />
                            В заметки
                          </>
                        )}
                      </button>
                    )}

                    {isLastMessage && hasUserMessage && !msg.noteAutoSaved && (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleRetry}
                        title="Перезапустить последний запрос"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-medium text-slate-400 transition hover:bg-white/10 hover:text-sky-200 disabled:opacity-40"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Повторить
                      </button>
                    )}

                    {msg.model && (
                      <span className="px-1 font-mono text-[9px] text-slate-500">
                        {msg.model}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex items-center gap-2 self-start rounded-2xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-sky-200 w-fit">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{statusText}</span>
          </div>
        )}
      </div>

      {/* Ошибка с кнопками «Повторить» и быстрым переходом на «Свой ключ» */}
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-200 space-y-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="leading-snug break-words">{error}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {hasUserMessage && (
              <button
                type="button"
                disabled={loading}
                onClick={handleRetry}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300/30 bg-rose-500/20 px-2 py-1 text-[10px] font-semibold text-rose-100 transition hover:bg-rose-500/35 disabled:opacity-40"
              >
                <RotateCcw className="w-3 h-3" />
                Повторить
              </button>
            )}
            {suggestCustomMode && mode === 'hub' && (
              <button
                type="button"
                onClick={() => switchMode('custom')}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-300/35 bg-sky-500/25 px-2.5 py-1 text-[10px] font-semibold text-sky-100 transition hover:bg-sky-500/40"
              >
                <KeyRound className="w-3 h-3" />
                Переключиться на «Свой ключ»
              </button>
            )}
          </div>
        </div>
      )}

      {/* Быстрые подсказки */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => applyQuickPrompt(item)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              dark
                ? 'border-white/10 bg-white/[0.05] text-slate-300 hover:border-sky-400/35 hover:bg-sky-500/15 hover:text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Поле ввода */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-end gap-2"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Спросите ИИ... (Enter — отправить)"
          className={`nexus-scroll flex-1 resize-none max-h-24 rounded-xl border px-3 py-2 text-xs outline-none transition ${
            dark
              ? 'border-white/10 bg-black/35 text-white placeholder-slate-500 focus:border-sky-400'
              : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-sky-600'
          }`}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Отправить сообщение"
          className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white transition hover:bg-sky-500 disabled:opacity-45 active:scale-95"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Центрированная инструкция по получению ключа Gemini */}
      <GeminiKeyGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        hasEnvKey={false}
        onSaveKey={(key) => {
          saveStoredApiKey(key);
          setStoredKey(key);
          switchMode('custom');
        }}
      />
    </div>
  );
}
