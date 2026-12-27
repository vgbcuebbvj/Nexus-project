// Supabase Edge Function: gemini-proxy
// Секреты задаются только на сервере:
//   supabase secrets set GEMINI_API_KEY=your_key_here
//   supabase secrets set ALLOWED_ORIGIN=https://your-domain.com (опционально)
// Деплой:
//   supabase functions deploy gemini-proxy

import { createClient } from 'npm:@supabase/supabase-js@2';

const GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
];

const DAILY_LIMITS: Record<string, number> = {
  guest: 5,
  free: 15,
  pro: 200,
};

const ATTEMPT_TIMEOUT_MS = 11_000;
const MAX_RETRIES_PER_MODEL = 1;
const RETRY_DELAY_MS = 650;

const DEFAULT_SYSTEM_INSTRUCTION =
  'Ты компактный встроенный ИИ-ассистент внутри рабочего хаба NEXUS. Отвечай лаконично, структурировано и по делу на русском языке. Для кода используй тройные обратные кавычки с языком, для шагов — короткие списки.';

// Быстрый in-memory счётчик дневных лимитов на уровне инстанса Edge Function.
// Для распределённого учёта между регионами при масштабировании можно перенести в таблицу Supabase (ai_usage).
const usageCounters = new Map<string, { day: string; count: number }>();

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') || '';
  const configuredOrigin = (Deno.env.get('ALLOWED_ORIGIN') || '').trim();
  const allowedOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
    ...(configuredOrigin ? configuredOrigin.split(',').map((s) => s.trim()) : []),
  ].filter(Boolean);

  const allowOrigin = allowedOrigins.includes(origin)
    ? origin
    : configuredOrigin || 'http://localhost:5173';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResponse(
  payload: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function getClientDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getClientIdentifier(req: Request, userId: string | null): string {
  if (userId) return `user:${userId}`;
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  return `ip:${forwarded || realIp || 'anonymous'}`;
}

function checkAndIncrementUsage(
  key: string,
  tier: string,
): { allowed: boolean; used: number; limit: number; remaining: number } {
  const limit = DAILY_LIMITS[tier] ?? DAILY_LIMITS.guest;
  const today = getClientDayKey();
  const existing = usageCounters.get(key);

  if (!existing || existing.day !== today) {
    usageCounters.set(key, { day: today, count: 1 });
    return { allowed: true, used: 1, limit, remaining: Math.max(0, limit - 1) };
  }

  if (existing.count >= limit) {
    return { allowed: false, used: existing.count, limit, remaining: 0 };
  }

  existing.count += 1;
  usageCounters.set(key, existing);
  return {
    allowed: true,
    used: existing.count,
    limit,
    remaining: Math.max(0, limit - existing.count),
  };
}

async function resolveUserTier(
  req: Request,
): Promise<{ userId: string | null; tier: 'guest' | 'free' | 'pro'; blocked?: boolean }> {
  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { userId: null, tier: 'guest' };
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return { userId: null, tier: 'guest' };
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim();
  const supabaseKey = (
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY')
  )?.trim();

  if (!supabaseUrl || !supabaseKey) {
    return { userId: null, tier: 'guest' };
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return { userId: null, tier: 'guest' };
    }

    const userId = userData.user.id;
    const { data: profile } = await supabase
      .from('profiles')
      .select('plan, is_blocked')
      .eq('id', userId)
      .maybeSingle();

    if (profile?.is_blocked) {
      return { userId, tier: 'guest', blocked: true };
    }

    const rawPlan = String(profile?.plan || 'free').toLowerCase();
    if (rawPlan === 'pro') return { userId, tier: 'pro' };
    return { userId, tier: 'free' };
  } catch {
    return { userId: null, tier: 'guest' };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiWithFallback(
  apiKey: string,
  body: string,
): Promise<{ text: string; model: string }> {
  let lastStatus = 500;
  let lastMessage = 'Не удалось получить ответ от Gemini API.';

  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    for (let attempt = 0; attempt <= MAX_RETRIES_PER_MODEL; attempt += 1) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        const data = await res.json().catch(() => null);

        if (res.ok) {
          const text = data?.candidates?.[0]?.content?.parts
            ?.map((part: { text?: string }) => part?.text || '')
            .join('')
            .trim();

          if (!text) {
            lastStatus = 502;
            lastMessage = 'Gemini вернул пустой ответ.';
            break;
          }
          return { text, model };
        }

        lastStatus = res.status;
        lastMessage = data?.error?.message || res.statusText || 'Ошибка Gemini API';

        const isTransient = res.status === 503 || res.status === 429 || res.status >= 500;
        if (isTransient && attempt < MAX_RETRIES_PER_MODEL) {
          await sleep(RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
        // На 404/429/503/5xx пробуем следующую модель из цепочки
        if (res.status === 404 || isTransient) {
          break;
        }
        // Фатальные ошибки (400/401/403) сразу пробрасываем
        throw Object.assign(new Error(lastMessage), { status: lastStatus });
      } catch (err) {
        clearTimeout(timeoutId);
        if (err && typeof err === 'object' && 'status' in err) {
          throw err;
        }
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        lastStatus = isAbort ? 504 : 502;
        lastMessage = isAbort
          ? `Таймаут запроса к ${model} (${ATTEMPT_TIMEOUT_MS / 1000} с)`
          : 'Ошибка соединения с Gemini API';

        if (attempt < MAX_RETRIES_PER_MODEL) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
      }
    }
  }

  throw Object.assign(new Error(lastMessage), { status: lastStatus });
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { error: 'Поддерживается только POST-запрос.', code: 'METHOD_NOT_ALLOWED' },
      405,
      corsHeaders,
    );
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!geminiApiKey) {
    return jsonResponse(
      {
        error: 'Серверный секрет GEMINI_API_KEY не настроен в Supabase.',
        code: 'NOT_CONFIGURED',
      },
      501,
      corsHeaders,
    );
  }

  let payload: {
    prompt?: string;
    messages?: Array<{ role?: string; text?: string }>;
    systemInstruction?: string;
  };
  try {
    payload = await req.json();
  } catch {
    return jsonResponse(
      { error: 'Некорректное JSON-тело запроса.', code: 'INVALID_JSON' },
      400,
      corsHeaders,
    );
  }

  const prompt = typeof payload?.prompt === 'string' ? payload.prompt.trim() : '';
  if (!prompt) {
    return jsonResponse(
      { error: 'Пустой запрос.', code: 'EMPTY_PROMPT' },
      400,
      corsHeaders,
    );
  }

  const { userId, tier, blocked } = await resolveUserTier(req);
  if (blocked) {
    return jsonResponse(
      { error: 'Ваш аккаунт заблокирован и не может использовать Hub AI.', code: 'ACCOUNT_BLOCKED' },
      403,
      corsHeaders,
    );
  }
  const usageKey = getClientIdentifier(req, userId);
  const quota = checkAndIncrementUsage(usageKey, tier);

  if (!quota.allowed) {
    return jsonResponse(
      {
        error: `Дневной лимит для тарифа ${tier.toUpperCase()} (${quota.limit} запросов) исчерпан. Попробуйте завтра или переключитесь на «Свой ключ».`,
        code: 'RATE_LIMIT',
        tier,
        used: quota.used,
        limit: quota.limit,
        remaining: 0,
      },
      429,
      corsHeaders,
    );
  }

  const rawMessages = Array.isArray(payload.messages) ? payload.messages : [];
  const contents = [
    ...rawMessages
      .filter(
        (m) =>
          (m?.role === 'user' || m?.role === 'assistant' || m?.role === 'model') &&
          typeof m?.text === 'string' &&
          m.text.trim().length > 0,
      )
      .slice(-8)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: String(m.text).slice(0, 4000) }],
      })),
    {
      role: 'user',
      parts: [{ text: prompt.slice(0, 4000) }],
    },
  ];

  const systemText =
    typeof payload.systemInstruction === 'string' && payload.systemInstruction.trim()
      ? payload.systemInstruction.trim().slice(0, 1200)
      : DEFAULT_SYSTEM_INSTRUCTION;

  const geminiBody = JSON.stringify({
    system_instruction: { parts: [{ text: systemText }] },
    contents,
    generationConfig: {
      temperature: 0.6,
      maxOutputTokens: 1024,
    },
  });

  try {
    const result = await callGeminiWithFallback(geminiApiKey, geminiBody);
    return jsonResponse(
      {
        text: result.text,
        model: result.model,
        tier,
        used: quota.used,
        limit: quota.limit,
        remaining: quota.remaining,
      },
      200,
      corsHeaders,
    );
  } catch (err) {
    const status =
      err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 502;
    const message =
      err instanceof Error ? err.message : 'Ошибка при обращении к Gemini API.';
    return jsonResponse(
      {
        error: message,
        code: status === 429 ? 'RATE_LIMIT' : status === 503 ? 'UNAVAILABLE' : 'GEMINI_ERROR',
      },
      status,
      corsHeaders,
    );
  }
});
