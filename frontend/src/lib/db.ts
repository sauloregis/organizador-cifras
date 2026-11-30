// Cópia local (IndexedDB) das músicas e repertórios do servidor.
// É ela que as telas leem: assim tudo funciona sem internet, com a última versão baixada.

import Dexie, { type Table } from 'dexie';
import type { Setlist, SharePayload, Song } from './types';

interface Meta {
  key: string;
  value: unknown;
}

class CifrasDB extends Dexie {
  songs!: Table<Song, string>;
  setlists!: Table<Setlist, string>;
  meta!: Table<Meta, string>;

  constructor() {
    // Nome diferente do banco da versão antiga (só no celular), que fica separado até ser enviado/apagado.
    super('cifras-louvor-servidor');
    this.version(1).stores({
      songs: 'id, title, updatedAt',
      setlists: 'id, date, updatedAt',
      meta: 'key',
    });
  }
}

export const db = new CifrasDB();

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

/** Apaga a cópia local (ao sair da conta). */
export async function clearLocalData(): Promise<void> {
  await db.transaction('rw', db.songs, db.setlists, db.meta, async () => {
    await db.songs.clear();
    await db.setlists.clear();
    await db.meta.clear();
  });
}

/** Identificador único (o mesmo formato que o servidor usa). */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // navegadores antigos / http sem cadeado
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Pede ao navegador para não apagar os dados quando faltar espaço. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch {
    /* navegador sem suporte */
  }
  return false;
}

export async function exportAll(): Promise<SharePayload> {
  return {
    app: 'cifras-louvor',
    v: 1,
    songs: await db.songs.toArray(),
    setlists: await db.setlists.toArray(),
  };
}
