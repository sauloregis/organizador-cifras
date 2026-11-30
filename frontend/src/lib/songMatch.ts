// Descobre se uma música já está cadastrada (mesmo nome; artista igual ou sem artista em um dos lados).

import { normalizeSearch } from './util';
import type { Song } from './types';

/** Nome sem acentos, maiúsculas, pontuação e espaços repetidos. */
export function matchKey(s: string | undefined): string {
  return normalizeSearch(s ?? '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function sameSong(a: Pick<Song, 'title' | 'artist'>, b: Pick<Song, 'title' | 'artist'>): boolean {
  if (!matchKey(a.title) || matchKey(a.title) !== matchKey(b.title)) return false;
  const aa = matchKey(a.artist);
  const ab = matchKey(b.artist);
  return !aa || !ab || aa === ab;
}

/** A primeira música de `songs` (fora `ignoreId`) que parece ser a mesma. */
export function findSameSong<T extends Pick<Song, 'id' | 'title' | 'artist'>>(
  songs: readonly T[],
  song: Pick<Song, 'title' | 'artist'>,
  ignoreId?: string,
): T | undefined {
  return songs.find((s) => s.id !== ignoreId && sameSong(s, song));
}
