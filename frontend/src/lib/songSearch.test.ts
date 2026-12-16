import { describe, expect, it } from 'vitest';
import { lyricLines, searchSongs } from './songSearch';
import type { Song } from './types';

let n = 0;
function song(title: string, content: string, artist?: string): Song {
  n++;
  return {
    id: `s${n}`,
    title,
    artist,
    key: 'G',
    sections: [{ id: 'a', label: 'Verso', type: 'verse', content }],
    arrangement: ['a'],
    createdAt: 0,
    updatedAt: n,
    version: 1,
  };
}

const santo = song('Santo', 'G          D\nSanto, santo é o Senhor,\nEm        C\nDeus do universo', 'Fulano');
const grande = song('Grande é o Senhor', 'C     G\nGrande é o Senhor e mui digno de louvor\nAm\nNa cidade do nosso Deus');
const fiel = song('Tu és fiel', 'D\nTu és fiel, Senhor, meu Pai celeste');

describe('lyricLines', () => {
  it('pega só a letra, sem as linhas de acordes', () => {
    expect(lyricLines(santo)).toEqual(['Santo, santo é o Senhor,', 'Deus do universo']);
  });
});

describe('searchSongs', () => {
  const all = [santo, grande, fiel];

  it('sem busca devolve todas em ordem alfabética', () => {
    expect(searchSongs(all, '  ').map((r) => r.song.title)).toEqual(['Grande é o Senhor', 'Santo', 'Tu és fiel']);
  });

  it('acha pelo trecho da letra ignorando acentos e pontuação, com o trecho destacado', () => {
    const r = searchSongs(all, 'mui digno de louvor');
    expect(r.map((x) => x.song.title)).toEqual(['Grande é o Senhor']);
    expect(r[0].snippet).toEqual({ before: 'Grande é o Senhor e ', match: 'mui digno de louvor', after: '' });
    expect(searchSongs(all, 'SENHOR MEU PAI')[0].snippet?.match).toBe('Senhor, meu Pai');
  });

  it('acha trecho que passa de uma linha para a outra', () => {
    const r = searchSongs(all, 'o senhor deus do')[0];
    expect(r.song.title).toBe('Santo');
    expect(r.snippet?.match).toBe('o Senhor, / Deus do');
  });

  it('acha com as palavras fora de ordem', () => {
    expect(searchSongs(all, 'cidade deus nosso').map((x) => x.song.title)).toEqual(['Grande é o Senhor']);
  });

  it('acha pelo nome primeiro, depois pela letra', () => {
    expect(searchSongs(all, 'senhor').map((x) => [x.song.title, !!x.snippet])).toEqual([
      ['Grande é o Senhor', false],
      ['Santo', true],
      ['Tu és fiel', true],
    ]);
  });

  it('acha pelo artista', () => {
    expect(searchSongs(all, 'fulano').map((x) => x.song.title)).toEqual(['Santo']);
  });

  it('não busca na letra com menos de 3 letras', () => {
    expect(searchSongs(all, 'mu')).toEqual([]);
  });

  it('não confunde acorde com letra', () => {
    expect(searchSongs([song('X', 'Am\nletra qualquer')], 'am')).toEqual([]);
  });
});
