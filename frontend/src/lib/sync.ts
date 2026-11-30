// Mantém a cópia local igual à do servidor: baixa só o que mudou desde a última vez.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { api, ApiError } from './api';
import { db, getMeta, setMeta } from './db';
import { getSession, setSession } from './session';
import type { Setlist, Song, User } from './types';

// ---- conversão do formato do servidor (null → undefined)

/* eslint-disable @typescript-eslint/no-explicit-any */
const u = <T,>(v: T | null | undefined): T | undefined => (v === null ? undefined : v);

export function songFromServer(d: any): Song {
  return {
    id: d.id,
    title: d.title ?? '',
    artist: u(d.artist),
    key: d.key ?? '',
    bpm: u(d.bpm),
    beatsPerBar: u(d.beatsPerBar),
    notes: u(d.notes),
    sections: d.sections ?? [],
    arrangement: d.arrangement ?? [],
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    version: d.version,
    updatedBy: u(d.updatedBy),
  };
}

export function setlistFromServer(d: any): Setlist {
  return {
    id: d.id,
    name: d.name ?? '',
    date: d.date ?? '',
    notes: u(d.notes),
    items: (d.items ?? []).map((i: any) => ({
      id: i.id,
      songId: i.songId,
      key: u(i.key),
      arrangement: u(i.arrangement),
      notes: u(i.notes),
    })),
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    version: d.version,
    updatedBy: u(d.updatedBy),
  };
}

interface SyncResponse {
  now: number;
  songs: any[];
  setlists: any[];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- estado da sincronização (para mostrar na tela)

export interface SyncState {
  status: 'idle' | 'syncing' | 'ok' | 'offline' | 'error';
  /** Última sincronização bem-sucedida (ms, relógio do aparelho). */
  lastOk?: number;
  error?: string;
}

let state: SyncState = { status: 'idle' };
const listeners = new Set<() => void>();
function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

// ---- sincronização

let running: Promise<void> | null = null;

export function syncNow(opts: { full?: boolean } = {}): Promise<void> {
  if (!running) running = doSync(!!opts.full).finally(() => (running = null));
  return running;
}

async function doSync(forceFull: boolean) {
  const session = getSession();
  if (!session) return;
  setState({ status: 'syncing' });
  try {
    const sameUser = (await getMeta<string>('user')) === session.user.id;
    const since = forceFull || !sameUser ? 0 : ((await getMeta<number>('lastSync')) ?? 0);
    const r = await api<SyncResponse>(`/api/sync?desde=${since}`);
    await db.transaction('rw', db.songs, db.setlists, db.meta, async () => {
      if (since === 0) {
        await db.songs.clear();
        await db.setlists.clear();
      }
      await db.songs.bulkDelete(r.songs.filter((s) => s.deleted).map((s) => s.id));
      await db.setlists.bulkDelete(r.setlists.filter((s) => s.deleted).map((s) => s.id));
      await db.songs.bulkPut(r.songs.filter((s) => !s.deleted).map(songFromServer));
      await db.setlists.bulkPut(r.setlists.filter((s) => !s.deleted).map(setlistFromServer));
      await db.meta.put({ key: 'lastSync', value: r.now });
      await db.meta.put({ key: 'user', value: session.user.id });
    });
    setState({ status: 'ok', lastOk: Date.now(), error: undefined });
    await setMeta('lastOk', Date.now());
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 0) setState({ status: 'offline', error: err.message });
    else setState({ status: 'error', error: err.message });
  }
}

/** Renova o login uma vez por dia (e atualiza o perfil, caso o administrador tenha mudado). */
async function renewSession() {
  const s = getSession();
  if (!s || Date.now() - s.issuedAt < 24 * 3600_000) return;
  try {
    const r = await api<{ token: string; user: User }>('/api/auth/renovar', { method: 'POST' });
    setSession(r.token, r.user);
  } catch {
    /* sem internet: tenta na próxima */
  }
}

/** Sincroniza ao abrir, ao voltar para o app, ao reconectar e a cada 2 minutos com o app aberto. */
export function startAutoSync(): () => void {
  let lastAttempt = 0;
  const run = () => {
    lastAttempt = Date.now();
    renewSession().finally(() => syncNow());
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible' && Date.now() - lastAttempt > 30_000) run();
  };
  const timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') run();
  }, 120_000);
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', onVisible);
  getMeta<number>('lastOk').then((t) => t && !state.lastOk && setState({ lastOk: t }));
  run();
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('online', run);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
