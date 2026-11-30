// Dados da versão antiga do app, que guardava tudo só no celular.
// Ficam num banco separado até alguém enviar para o servidor (editores) ou apagar.

import Dexie from 'dexie';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { syncNow } from './sync';
import type { Setlist, SharePayload, Song } from './types';

const LEGACY_DB = 'cifras-louvor';

function open() {
  const old = new Dexie(LEGACY_DB);
  old.version(1).stores({ songs: 'id, title, updatedAt', setlists: 'id, date, updatedAt' });
  return old;
}

/** A música de exemplo que a versão antiga criava sozinha não precisa ir para o servidor. */
const isExample = (s: Song) => s.title === 'Música de exemplo' && s.artist === 'Cifras Louvor';

export async function legacyPayload(): Promise<SharePayload | null> {
  if (!(await Dexie.exists(LEGACY_DB))) return null;
  const old = open();
  try {
    const songs = (await old.table<Song>('songs').toArray()).filter((s) => !isExample(s));
    const setlists = await old.table<Setlist>('setlists').toArray();
    if (!songs.length && !setlists.length) return null;
    return { app: 'cifras-louvor', v: 1, songs, setlists };
  } finally {
    old.close();
  }
}

export async function discardLegacy(): Promise<void> {
  await Dexie.delete(LEGACY_DB);
  notify();
}

export interface UploadResult {
  songs: number;
  setlists: number;
}

/** Envia músicas/repertórios (backup ou versão antiga) para o servidor. Músicas repetidas não duplicam. */
export async function uploadPayload(payload: SharePayload): Promise<UploadResult> {
  const r = await api<UploadResult>('/api/importar', {
    method: 'POST',
    body: { songs: payload.songs, setlists: payload.setlists },
  });
  await syncNow();
  return r;
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Resumo dos dados antigos deste aparelho (null = não há). */
export function useLegacy() {
  const [payload, setPayload] = useState<SharePayload | null>(null);
  const refresh = useCallback(() => {
    legacyPayload().then(setPayload, () => setPayload(null));
  }, []);
  useEffect(() => {
    refresh();
    listeners.add(refresh);
    return () => void listeners.delete(refresh);
  }, [refresh]);
  return payload;
}
