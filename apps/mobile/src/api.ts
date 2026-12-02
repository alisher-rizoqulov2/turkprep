import * as storage from './storage';
import type { TokensDto } from '../../../packages/shared/src';

// Telefondan sinashda kompyuterning tarmoqdagi manzili kerak (.env.example ga qarang)
const DEFAULT_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3100';
const KEY = 'turkprep.tokens';
const SERVER_KEY = 'turkprep.server';

/**
 * Faqat SINOV yig'ilmasida server manzilini ilovaning o'zida yozish mumkin.
 * Production'da o'chiq: aks holda o'quvchini boshqa serverga yo'naltirib, parolini olish mumkin bo'lardi.
 */
export const canChooseServer = process.env.EXPO_PUBLIC_SERVER_CHOICE === '1';

let base = DEFAULT_BASE;
export const serverAddress = () => base;

/** "192.168.1.5" -> "http://192.168.1.5:3100" */
function normalizeServer(input: string): string {
  const text = input.trim().replace(/\/+$/, '');
  const match = /^(?:(https?):\/\/)?([a-z0-9.-]+)(?::(\d{1,5}))?$/i.exec(text);
  if (!match) throw new Error("Server manzili noto'g'ri. Masalan: 192.168.1.5:3100");
  const [, scheme, host, port] = match;
  const defaultPort = !port && !scheme ? ':3100' : '';
  return `${(scheme ?? 'http').toLowerCase()}://${host}${port ? `:${port}` : defaultPort}`;
}

export async function loadServer(): Promise<void> {
  if (canChooseServer) base = (await storage.getItemAsync(SERVER_KEY)) ?? DEFAULT_BASE;
}

/** Manzil o'zgarsa tokenlar o'chiriladi: bir server tokeni boshqasiga yuborilmaydi */
export async function setServer(input: string): Promise<string> {
  if (!canChooseServer) return base;
  const next = normalizeServer(input);
  if (next !== base) {
    await saveTokens(null);
    base = next;
    await storage.setItemAsync(SERVER_KEY, next);
  }
  return next;
}

/** Himoyalangan manzil 401 qaytarsa, demak bu bizning server va unga yetib bordik */
export async function checkServer(): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  let status: number;
  try {
    status = (await fetch(`${base}/auth/me`, { signal: controller.signal })).status;
  } catch {
    throw new Error(`${base} ga ulanib bo'lmadi. Telefon va kompyuter bitta tarmoqdami?`);
  } finally {
    clearTimeout(timer);
  }
  if (status !== 401) throw new Error(`Bu manzilda TurkPrep serveri yo'q (javob: ${status})`);
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let tokens: TokensDto | null = null;
let onSignedOut = () => {};
export const setSignedOutHandler = (fn: () => void) => {
  onSignedOut = fn;
};

export async function loadTokens(): Promise<boolean> {
  const raw = await storage.getItemAsync(KEY);
  tokens = raw ? JSON.parse(raw) : null;
  return tokens !== null;
}

export async function saveTokens(next: TokensDto | null): Promise<void> {
  tokens = next;
  if (next) await storage.setItemAsync(KEY, JSON.stringify(next));
  else await storage.deleteItemAsync(KEY);
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const controller = new AbortController();
  const upload = body instanceof FormData;
  const timer = setTimeout(() => controller.abort(), upload ? 60_000 : 15_000);
  try {
    return await fetch(base + path, {
      method,
      headers: {
        ...(body && !upload ? { 'Content-Type': 'application/json' } : {}),
        ...(tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : {}),
      },
      body: upload ? body : body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// Refresh token bir marta ishlaydi, shuning uchun bir vaqtda bitta yangilash
let refreshing: Promise<boolean> | null = null;
function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    if (!tokens) return false;
    const res = await send('POST', '/auth/refresh', { refreshToken: tokens.refreshToken });
    if (res.ok) await saveTokens(await res.json());
    return res.ok;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await send(method, path, body);
    if (res.status === 401 && path !== '/auth/login') {
      if (await refresh()) res = await send(method, path, body);
      if (res.status === 401) {
        await saveTokens(null);
        onSignedOut();
      }
    }
  } catch {
    throw new ApiError(0, "Serverga ulanib bo'lmadi. Internetni tekshiring");
  }
  const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
  if (!res.ok) {
    const message = res.status === 429 ? "So'rovlar juda ko'p. Birozdan keyin urining" : data?.message;
    throw new ApiError(res.status, Array.isArray(message) ? message.join('; ') : (message ?? 'Xatolik'));
  }
  return data as T;
}
