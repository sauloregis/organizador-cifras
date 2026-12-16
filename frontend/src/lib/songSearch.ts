// Busca de músicas por nome, artista ou trecho da letra (sem acentos, maiúsculas nem pontuação).

import { parseLines } from './chords';
import { byTitle } from './util';
import type { Song } from './types';

/** Texto normalizado + posição, no texto original, de cada caractere normalizado. */
interface Folded {
  text: string;
  map: number[];
}

/** Tira acentos, deixa minúsculo, troca pontuação por espaço e junta espaços repetidos. */
function fold(s: string): Folded {
  let text = '';
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const n = s[i]
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ' ');
    for (const ch of n) {
      if (ch === ' ' && (text === '' || text.endsWith(' '))) continue;
      text += ch;
      map.push(i);
    }
  }
  if (text.endsWith(' ')) {
    text = text.slice(0, -1);
    map.pop();
  }
  return { text, map };
}

export function foldQuery(q: string): string {
  return fold(q).text;
}

/** Linhas de letra (sem as linhas de acordes) de todas as partes, sem repetir partes. */
export function lyricLines(song: Pick<Song, 'sections'>): string[] {
  const out: string[] = [];
  for (const s of song.sections) {
    for (const l of parseLines(s.content)) {
      const t = l.kind === 'pair' ? l.lyric : l.kind === 'lyric' ? l.text : '';
      if (t.trim()) out.push(t.trim().replace(/\s+/g, ' '));
    }
  }
  return out;
}

interface Index {
  updatedAt: number;
  name: string;
  /** letra numa linha só, com " / " entre as linhas */
  lyrics: string;
  folded: Folded;
}

const cache = new Map<string, Index>();

function indexOf(song: Song): Index {
  const hit = cache.get(song.id);
  if (hit && hit.updatedAt === song.updatedAt) return hit;
  const lyrics = lyricLines(song).join(' / ');
  const idx = { updatedAt: song.updatedAt, name: fold(`${song.title} ${song.artist ?? ''}`).text, lyrics, folded: fold(lyrics) };
  cache.set(song.id, idx);
  return idx;
}

export interface Snippet {
  before: string;
  match: string;
  after: string;
}

export interface SearchResult {
  song: Song;
  /** Trecho da letra onde achou (só quando não achou pelo nome). */
  snippet?: Snippet;
}

/** Pedaço da letra em volta de [start, end) do texto original, cortado nas divisões de linha. */
function makeSnippet(lyrics: string, start: number, end: number): Snippet {
  const SEP = ' / ';
  const from = lyrics.lastIndexOf(SEP, start);
  const lineStart = from < 0 ? 0 : from + SEP.length;
  const to = lyrics.indexOf(SEP, end);
  const lineEnd = to < 0 ? lyrics.length : to;
  let before = lyrics.slice(lineStart, start);
  let after = lyrics.slice(end, lineEnd);
  // linha muito comprida: mostra só o pedaço perto do trecho
  if (before.length > 40) before = '…' + before.slice(-40).replace(/^\S*\s/, '');
  if (after.length > 60) after = after.slice(0, 60).replace(/\s\S*$/, '') + '…';
  return { before, match: lyrics.slice(start, end), after };
}

/** Acha o trecho na letra: primeiro a frase inteira; senão, todas as palavras em qualquer ordem. */
function findInLyrics(idx: Index, term: string): { snippet: Snippet; exact: boolean } | undefined {
  const { text, map } = idx.folded;
  if (!text) return undefined;
  const at = text.indexOf(term);
  if (at >= 0) return { snippet: makeSnippet(idx.lyrics, map[at], map[at + term.length - 1] + 1), exact: true };
  const words = term.split(' ').filter((w) => w.length > 1);
  if (words.length < 2 || !words.every((w) => text.includes(w))) return undefined;
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a));
  const w = text.indexOf(longest);
  return { snippet: makeSnippet(idx.lyrics, map[w], map[w + longest.length - 1] + 1), exact: false };
}

/** Letra só é buscada a partir deste tamanho (senão quase toda música aparece). */
export const MIN_LYRIC_SEARCH = 3;

/**
 * Ordem: achadas pelo nome/artista, depois pela frase exata na letra, depois pelas palavras soltas;
 * cada grupo em ordem alfabética.
 */
export function searchSongs(songs: readonly Song[], q: string): SearchResult[] {
  const term = foldQuery(q);
  if (!term) return [...songs].sort(byTitle).map((song) => ({ song }));
  const words = term.split(' ');
  const byName: SearchResult[] = [];
  const byPhrase: SearchResult[] = [];
  const byWords: SearchResult[] = [];
  for (const song of songs) {
    const idx = indexOf(song);
    if (idx.name.includes(term) || words.every((w) => idx.name.includes(w))) {
      byName.push({ song });
      continue;
    }
    if (term.length < MIN_LYRIC_SEARCH) continue;
    const found = findInLyrics(idx, term);
    if (found) (found.exact ? byPhrase : byWords).push({ song, snippet: found.snippet });
  }
  const sort = (a: SearchResult, b: SearchResult) => byTitle(a.song, b.song);
  return [...byName.sort(sort), ...byPhrase.sort(sort), ...byWords.sort(sort)];
}
