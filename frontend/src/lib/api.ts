// Comunicação com o servidor (API em C#).

import { clearSession, getSession } from './session';

/** Endereço da API. Em produção vem de VITE_API_URL (configurada na Vercel). */
export const API_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? `http://${location.hostname}:5124` : '')
).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** No conflito (409): a versão que está no servidor agora. */
    public current?: unknown,
  ) {
    super(message);
  }
  get offline() {
    return this.status === 0;
  }
}

/** O servidor gratuito "dorme" sem uso e pode levar até ~1 minuto para acordar. */
const TIMEOUT_MS = 75_000;

type Body = Record<string, unknown> | unknown[] | object;

export async function api<T>(path: string, init: { method?: string; body?: Body } = {}): Promise<T> {
  if (!API_URL) throw new ApiError(0, 'O endereço do servidor não foi configurado (VITE_API_URL).');
  const session = getSession();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (session) headers.Authorization = `Bearer ${session.token}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let resp: Response;
  try {
    resp = await fetch(API_URL + path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: ctrl.signal,
    });
  } catch {
    throw new ApiError(0, navigator.onLine ? 'Não consegui falar com o servidor. Tente de novo.' : 'Sem internet.');
  } finally {
    clearTimeout(timer);
  }

  if (resp.status === 401 && session) {
    // login vencido, senha trocada em outro aparelho ou acesso desativado
    clearSession();
    throw new ApiError(401, 'Sua sessão terminou. Entre de novo.');
  }
  if (resp.status === 204) return undefined as T;

  const data = await resp.json().catch(() => null);
  if (!resp.ok) throw new ApiError(resp.status, errorMessage(resp.status, data), data?.current);
  return data as T;
}

function errorMessage(status: number, data: { message?: string; title?: string; errors?: Record<string, string[]> } | null) {
  if (data?.message) return data.message;
  if (data?.errors) return 'Confira os dados: ' + Object.values(data.errors).flat().join(' ');
  if (status === 403) return 'Você não tem permissão para fazer isso.';
  if (status === 429) return 'Muitas tentativas. Espere um minuto e tente de novo.';
  return data?.title ?? `Erro no servidor (${status}).`;
}
