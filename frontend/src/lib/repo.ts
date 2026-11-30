// Gravações: vão primeiro para o servidor e, dando certo, atualizam a cópia local.
// (Editar exige internet; ler funciona sempre.)

import { api, ApiError } from './api';
import { db } from './db';
import { setlistFromServer, songFromServer, syncNow } from './sync';
import type { Setlist, Song } from './types';

/** Mantém a cópia local coerente quando o servidor recusa (conflito ou item já excluído). */
async function onFailure(e: unknown, table: 'songs' | 'setlists', id: string) {
  if (!(e instanceof ApiError)) return;
  if (e.status === 409 && e.current) {
    if (table === 'songs') await db.songs.put(songFromServer(e.current));
    else await db.setlists.put(setlistFromServer(e.current));
  }
  if (e.status === 404) await db[table].delete(id);
}

export async function createSong(song: Song): Promise<Song> {
  const saved = songFromServer(await api('/api/cifras', { method: 'POST', body: song }));
  await db.songs.put(saved);
  return saved;
}

export async function updateSong(song: Song): Promise<Song> {
  try {
    const saved = songFromServer(await api(`/api/cifras/${song.id}`, { method: 'PUT', body: song }));
    await db.songs.put(saved);
    return saved;
  } catch (e) {
    await onFailure(e, 'songs', song.id);
    throw e;
  }
}

export async function removeSong(id: string): Promise<void> {
  await api(`/api/cifras/${id}`, { method: 'DELETE' });
  await db.songs.delete(id);
  void syncNow(); // o servidor também tirou a música dos repertórios
}

export async function createSetlist(data: Pick<Setlist, 'name' | 'date'>): Promise<Setlist> {
  const saved = setlistFromServer(await api('/api/repertorios', { method: 'POST', body: { ...data, items: [] } }));
  await db.setlists.put(saved);
  return saved;
}

export async function updateSetlist(setlist: Setlist): Promise<Setlist> {
  try {
    const saved = setlistFromServer(await api(`/api/repertorios/${setlist.id}`, { method: 'PUT', body: setlist }));
    await db.setlists.put(saved);
    return saved;
  } catch (e) {
    await onFailure(e, 'setlists', setlist.id);
    throw e;
  }
}

export async function removeSetlist(id: string): Promise<void> {
  await api(`/api/repertorios/${id}`, { method: 'DELETE' });
  await db.setlists.delete(id);
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
