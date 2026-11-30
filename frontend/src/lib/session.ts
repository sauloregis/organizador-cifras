// Quem está logado neste aparelho. O token fica guardado para o app abrir mesmo sem internet.

import { useSyncExternalStore } from 'react';
import type { Role, User } from './types';

export interface Session {
  token: string;
  user: User;
  /** Quando o token foi obtido/renovado (ms). */
  issuedAt: number;
}

const KEY = 'cifras-louvor:sessao';

function load(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

let current = load();
const listeners = new Set<() => void>();

export function getSession(): Session | null {
  return current;
}

export function setSession(token: string, user: User) {
  current = { token, user, issuedAt: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* modo privado */
  }
  listeners.forEach((l) => l());
}

export function clearSession() {
  current = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignora */
  }
  listeners.forEach((l) => l());
}

export function useSession(): Session | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}

export const canEdit = (role?: Role) => role === 'Administrador' || role === 'Editor';
export const isAdmin = (role?: Role) => role === 'Administrador';

export const ROLE_LABEL: Record<Role, string> = {
  Administrador: 'Administrador',
  Editor: 'Editor',
  Leitor: 'Leitor',
};
