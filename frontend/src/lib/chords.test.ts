import { describe, expect, it } from 'vitest';
import {
  buildSegments,
  chordTokens,
  isChord,
  normalizeChord,
  parseLines,
  semitonesBetween,
  shiftKey,
  splitGluedChords,
  tokensToString,
  transposeChord,
  transposeTokens,
  prefersFlats,
} from './chords';
import { parseSongText, songToText, resolveArrangement } from './songText';

describe('isChord', () => {
  it.each(['G', 'Am', 'C7M', 'F#m7(b5)', 'Bb7M(9)', 'E7(4/9)', 'G/B', 'D4', 'Asus4', 'Cº', 'Cmaj7', 'Dm7/C', 'C/9', '(G)', 'Am)'])(
    'reconhece %s',
    (c) => expect(isChord(c)).toBe(true),
  );
  it.each(['Senhor', 'Eu', 'Amor', 'Deus', 'de', 'H', 'Gloria'])('rejeita %s', (c) => expect(isChord(c)).toBe(false));
});

describe('linhas', () => {
  it('detecta linha de cifra com símbolos extras', () => {
    expect(chordTokens('| G   D/F#  | Em  C |  (2x)')).not.toBeNull();
    expect(chordTokens('Em tua presença')).toBeNull();
    expect(chordTokens('A minha alma')).toBeNull();
  });

  it('agrupa cifra + letra em pares', () => {
    const lines = parseLines('G       D\nSanto, santo\n\nEm  C\n');
    expect(lines[0].kind).toBe('pair');
    expect(lines[1].kind).toBe('empty');
    expect(lines[2].kind).toBe('chords');
  });

  it('reconhece tablatura', () => {
    expect(parseLines('e|-----3---|')[0].kind).toBe('tab');
  });
});

describe('transposição', () => {
  it('transpõe raiz, sufixo e baixo', () => {
    expect(transposeChord('G/B', 2, false)).toBe('A/C#');
    expect(transposeChord('F#m7(b5)', 1, false)).toBe('Gm7(b5)');
    expect(transposeChord('E7(4/9)', -2, true)).toBe('D7(4/9)');
    expect(transposeChord('C', 3, true)).toBe('Eb');
    expect(transposeChord('(Am)', 2, false)).toBe('(Bm)');
  });

  it('calcula semitons e tons', () => {
    expect(semitonesBetween('G', 'A')).toBe(2);
    expect(semitonesBetween('A', 'G')).toBe(10);
    expect(shiftKey('G', 1)).toBe('Ab');
    expect(shiftKey('Em', -1)).toBe('Ebm');
    expect(prefersFlats('F')).toBe(true);
    expect(prefersFlats('Dm')).toBe(true);
    expect(prefersFlats('E')).toBe(false);
  });

  it('mantém colunas ao reconstruir a linha', () => {
    const tokens = chordTokens('G     D/F#  Em')!;
    expect(tokensToString(transposeTokens(tokens, 2, false))).toBe('A     E/G#  F#m');
    // acorde que cresce empurra o próximo, sempre com um espaço
    expect(tokensToString(transposeTokens(chordTokens('C D')!, 1, false))).toBe('C# D#');
  });
});

describe('buildSegments', () => {
  it('ancora acordes na letra e não quebra palavras', () => {
    const tokens = chordTokens('G       D')!;
    const segs = buildSegments(tokens, 'Santo, santo');
    const words = segs.filter((s) => s.type === 'word');
    expect(words[0]).toEqual({ type: 'word', parts: [{ chord: 'G', text: 'Santo,' }] });
    // "santo" começa na coluna 7, D está na coluna 8 => palavra dividida em 2 partes
    expect(words[1]).toEqual({ type: 'word', parts: [{ text: 's' }, { chord: 'D', text: 'anto' }] });
  });

  it('acorde no espaço antes da palavra é ancorado nela', () => {
    //                            col 19 = espaço antes de "teste"
    const segs = buildSegments(chordTokens('                   B/D#')!, '  Primeira linha de teste');
    const last = segs[segs.length - 1];
    expect(last).toEqual({ type: 'word', parts: [{ chord: 'B/D#', text: 'teste' }] });
  });

  it('acorde depois do fim da letra continua visível', () => {
    const segs = buildSegments(chordTokens('G          C')!, 'Amém');
    expect(segs).toEqual([
      { type: 'word', parts: [{ chord: 'G', text: 'Amém' }] },
      { type: 'space', text: '       ' },
      { type: 'tail', chords: 'C' },
    ]);
  });

  it('acorde logo depois da última letra não gruda na palavra', () => {
    const segs = buildSegments(chordTokens('C       D')!, 'procurar');
    expect(segs).toEqual([
      { type: 'word', parts: [{ chord: 'C', text: 'procurar' }] },
      { type: 'space', text: ' ' },
      { type: 'tail', chords: 'D' },
    ]);
  });

  it('transição depois da letra fica num bloco só, com o espaçamento entre os acordes', () => {
    const [line] = parseLines('C                                  G  F  G\nSenhor, Deus    bendito');
    if (line.kind !== 'pair') throw new Error('deveria ser cifra + letra');
    const segs = buildSegments(line.chords, line.lyric);
    expect(segs.slice(-3)).toEqual([
      { type: 'word', parts: [{ text: 'bendito' }] },
      { type: 'space', text: ' '.repeat(8) }, // distância limitada para caber no celular
      { type: 'tail', chords: 'G  F  G' },
    ]);
    // muda de tom junto com o resto
    const up = buildSegments(transposeTokens(line.chords, 2, false), line.lyric);
    expect(up[up.length - 1]).toEqual({ type: 'tail', chords: 'A  G  A' });
  });

  it('linha só com acordes depois da letra', () => {
    const segs = buildSegments(chordTokens('               G  F')!, 'Santo é Deus');
    expect(segs[0]).toEqual({ type: 'word', parts: [{ text: 'Santo' }] });
    expect(segs[segs.length - 1]).toEqual({ type: 'tail', chords: 'G  F' });
  });
});

describe('parseSongText', () => {
  const text = `Tom: G
BPM: 72

[Intro] G  D  Em  C

[Primeira Parte]
G         D
Linha um da estrofe

[Refrão]
C        G
Linha do refrão

[Primeira Parte]

[Refrão]
C        G
Linha do refrão
`;

  it('extrai metadados, seções e repetições', () => {
    const parsed = parseSongText(text);
    expect(parsed.key).toBe('G');
    expect(parsed.bpm).toBe(72);
    expect(parsed.sections.map((s) => s.label)).toEqual(['Intro', 'Primeira Parte', 'Refrão']);
    expect(parsed.sections.map((s) => s.type)).toEqual(['intro', 'verse', 'chorus']);
    expect(parsed.order).toEqual(['intro', 'primeira-parte', 'refrao', 'primeira-parte', 'refrao']);
    expect(parsed.sections[0].content).toBe('G  D  Em  C');
  });

  it('mesmo nome com conteúdo diferente vira uma nova seção', () => {
    const parsed = parseSongText('[Refrão]\nC\nUm\n\n[Refrão]\nD\nDois');
    expect(parsed.sections.map((s) => s.label)).toEqual(['Refrão', 'Refrão (2)']);
  });

  it('mantém ids existentes e faz ida e volta', () => {
    const first = parseSongText(text);
    const song = { sections: first.sections.map((s) => ({ ...s, id: 'x-' + s.id })), arrangement: [] as string[] };
    song.arrangement = first.order.map((id) => 'x-' + id);
    const again = parseSongText(songToText(song), song.sections);
    expect(again.sections.map((s) => s.id)).toEqual(song.sections.map((s) => s.id));
    expect(again.sections.map((s) => s.content)).toEqual(song.sections.map((s) => s.content));
  });

  it('usa as linhas soltas do topo como nome e artista', () => {
    const p = parseSongText('Nome da Música\nArtista X\n\nTom: D\n\n[Intro] D A\n\n[Refrão]\nD\nLetra');
    expect(p.titleGuess).toBe('Nome da Música');
    expect(p.artistGuess).toBe('Artista X');
    expect(p.sections.map((s) => s.label)).toEqual(['Intro', 'Refrão']);
    expect(p.key).toBe('D');
  });

  it('texto sem seções vira uma parte "Letra"', () => {
    const p = parseSongText('G\nUma linha\nC\nOutra');
    expect(p.sections.map((s) => s.label)).toEqual(['Letra']);
  });

  it('sugere o tom pelo primeiro acorde quando não informado', () => {
    expect(parseSongText('[Intro]\nEm  C  G  D').key).toBe('Em');
  });

  it('resolve arranjo ignorando ids inválidos', () => {
    const p = parseSongText(text);
    const song = { id: 's', title: 't', key: 'G', sections: p.sections, arrangement: p.order, createdAt: 0, updatedAt: 0, version: 1 };
    expect(resolveArrangement(song, ['refrao', 'nao-existe', 'intro']).map((s) => s.id)).toEqual(['refrao', 'intro']);
    expect(resolveArrangement(song).length).toBe(5);
  });
});

describe('acordes grudados (hinário)', () => {
  it('separa D4D, B-E4 e A-G', () => {
    expect(splitGluedChords('D4D')?.map((p) => p.text)).toEqual(['D4', 'D']);
    expect(splitGluedChords('B-E4')?.map((p) => p.text)).toEqual(['B-', 'E4']);
    expect(splitGluedChords('A-G')?.map((p) => p.text)).toEqual(['A-', 'G']);
    expect(splitGluedChords('E4E')).toEqual([
      { text: 'E4', offset: 0 },
      { text: 'E', offset: 2 },
    ]);
  });

  it('não mexe em acorde normal nem em palavra', () => {
    expect(splitGluedChords('C/E')).toBeNull();
    expect(splitGluedChords('Am7')).toBeNull();
    expect(splitGluedChords('BEBE')).toBeNull();
    expect(splitGluedChords('Deus')).toBeNull();
    expect(splitGluedChords('Olhai,')).toBeNull();
  });

  it('linha do hinário vira linha de cifra', () => {
    const t = chordTokens('B- E4E A- G  D  A   D');
    expect(t?.map((x) => x.text)).toEqual(['B-', 'E4', 'E', 'A-', 'G', 'D', 'A', 'D']);
    expect(chordTokens('G    D    G C   D4D')?.map((x) => [x.text, x.col])).toEqual([
      ['G', 0],
      ['D', 5],
      ['G', 10],
      ['C', 12],
      ['D4', 16],
      ['D', 18],
    ]);
    expect(parseLines('G    D    G C   D4D\nOlhai, admirados, a sua humildade,')[0].kind).toBe('pair');
  });

  it('transpõe cada acorde separado', () => {
    expect(tokensToString(transposeTokens(chordTokens('G  D4D')!, 2, false))).toBe('A  E4 E');
  });

  it('frase em maiúsculas continua sendo letra', () => {
    expect(chordTokens('DEUS É BOM')).toBeNull();
  });
});

describe('acordes grudados só de letras', () => {
  it('"DG" vira D e G quando a linha já é cifra', () => {
    expect(chordTokens('E-A   DG   A4A   D')?.map((t) => t.text)).toEqual(['E-', 'A', 'D', 'G', 'A4', 'A', 'D']);
  });
  it('sozinho continua sendo letra', () => {
    expect(chordTokens('BEBE')).toBeNull();
    expect(chordTokens('CABE')).toBeNull();
  });
});

describe('acordes diminutos', () => {
  const texts = (l: string) => chordTokens(l)?.map((t) => t.text);

  it('reconhece as formas de escrever', () => {
    for (const c of ['F#°', 'F#º', 'F#dim', 'F#O', 'G#o', 'Bbo', 'C°7', 'F#O7', 'Cdim7', 'F#°/A']) expect(isChord(c)).toBe(true);
    expect(normalizeChord('F#O')).toBe('F#°');
    expect(normalizeChord('(F#O)')).toBe('(F#°)');
    expect(normalizeChord('Olhai')).toBe('Olhai');
  });

  it('"O" elevado do hinário vira diminuto (Hino 239)', () => {
    expect(texts('F#O C  A- G D  G')).toEqual(['F#°', 'C', 'A-', 'G', 'D', 'G']);
    expect(parseLines('F#O C  A- G D  G\nUma linha de letra aqui')[0].kind).toBe('pair');
  });

  it('sem sustenido ou grudado, quando a linha já é cifra', () => {
    expect(texts('E   FO       F#- B')).toEqual(['E', 'F°', 'F#-', 'B']);
    expect(texts('D       DOD     B-    A4A')).toEqual(['D', 'D°', 'D', 'B-', 'A4', 'A']);
    expect(texts('C     D#OCA- D-  G')).toEqual(['C', 'D#°', 'C', 'A-', 'D-', 'G']);
  });

  it('muda de tom', () => {
    expect(tokensToString(transposeTokens(chordTokens('F#O  C')!, 2, false))).toBe('G#°  D');
  });

  it('palavras parecidas continuam sendo letra', () => {
    for (const l of ['Do', 'Ao', 'DO', 'CEDO', 'DADO', 'Do céu', 'AO DEUS', 'DO CÉU', 'E o Deus']) expect(chordTokens(l)).toBeNull();
  });

  it('final alternativo entre parênteses', () => {
    expect(texts('C  E-  F  (C E- F F#O ) 2a vez')).not.toBeUndefined();
    expect(texts('C  G  ( C G C )2a vez')).not.toBeUndefined();
  });
});
