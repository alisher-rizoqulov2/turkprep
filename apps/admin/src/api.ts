import type { TokensDto } from '@turkprep/shared';

export const API_BASE: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3100';
const BASE = API_BASE;
const KEY = 'turkprep.tokens';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const load = (): TokensDto | null => JSON.parse(localStorage.getItem(KEY) ?? 'null');
export const saveTokens = (t: TokensDto | null) =>
  t ? localStorage.setItem(KEY, JSON.stringify(t)) : localStorage.removeItem(KEY);
export const hasTokens = () => load() !== null;

let onSignedOut = () => {};
export const setSignedOutHandler = (fn: () => void) => (onSignedOut = fn);

function send(method: string, path: string, body?: unknown): Promise<Response> {
  const tokens = load();
  // Fayl (Blob) o'z turi bilan, qolgan hamma narsa JSON bo'lib yuboriladi
  const file = body instanceof Blob ? body : null;
  return fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': file ? file.type : 'application/json' } : {}),
      ...(tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : {}),
    },
    body: file ?? (body ? JSON.stringify(body) : undefined),
  });
}

// Refresh token bir marta ishlaydi, shuning uchun bir vaqtda bitta yangilash
let refreshing: Promise<boolean> | null = null;
function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const tokens = load();
    if (!tokens) return false;
    const res = await send('POST', '/auth/refresh', { refreshToken: tokens.refreshToken });
    if (res.ok) saveTokens(await res.json());
    return res.ok;
  })().finally(() => (refreshing = null));
  return refreshing;
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await send(method, path, body);
    if (res.status === 401 && path !== '/auth/login') {
      if (await refresh()) res = await send(method, path, body);
      if (res.status === 401) {
        saveTokens(null);
        onSignedOut();
      }
    }
  } catch {
    throw new ApiError(0, "Serverga ulanib bo'lmadi");
  }
  const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
  if (!res.ok) {
    const message = res.status === 429 ? "So'rovlar juda ko'p. Birozdan keyin urining" : data?.message;
    throw new ApiError(res.status, Array.isArray(message) ? message.join('; ') : message ?? 'Xatolik');
  }
  return data as T;
}
