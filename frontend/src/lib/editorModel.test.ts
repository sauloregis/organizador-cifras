import { describe, expect, it } from 'vitest';
import { chordsFromText, contentToLines, copyLine, copySection, defaultLabel, linesToContent, normalizeChords, type ESection } from './editorModel';

describe('editorModel', () => {
  it('texto → linhas → texto preserva a cifra', () => {
    const content = 'G  D  Em  C\n\nG         D/F#\nLinha um da estrofe\n          Em7\nsó um acorde\nLinha sem acorde\ne|---3---|';
    expect(linesToContent(contentToLines(content))).toBe(content);
  });

  it('mover acorde muda a coluna e mantém a letra', () => {
    const lines = contentToLines('G       D\nSanto, santo');
    const moved = lines.map((l) => ({ ...l, chords: l.chords.map((c) => (c.text === 'D' ? { ...c, col: 7 } : c)) }));
    expect(linesToContent(moved)).toBe('G      D\nSanto, santo');
  });

  it('acordes sobrepostos são afastados', () => {
    const r = normalizeChords([
      { id: 'a', col: 0, text: 'Am7' },
      { id: 'b', col: 2, text: 'D' },
    ]);
    expect(r.map((c) => c.col)).toEqual([0, 4]);
  });

  it('nomes padrão não se repetem', () => {
    expect(defaultLabel('verse', ['Primeira Parte'])).toBe('Segunda Parte');
    expect(defaultLabel('chorus', ['Refrão'])).toBe('Refrão 2');
    expect(defaultLabel('bridge', [])).toBe('Ponte');
  });
});

describe('copiar no editor', () => {
  const sec = (label: string, type: ESection['type'], content = 'G       D\nSanto, santo'): ESection => ({ id: 's', label, type, lines: contentToLines(content) });

  it('linha copiada tem o mesmo conteúdo e ids novos', () => {
    const [line] = contentToLines('G       D\nSanto, santo');
    const copy = copyLine(line);
    expect(linesToContent([copy])).toBe(linesToContent([line]));
    expect(copy.id).not.toBe(line.id);
    expect(copy.chords.some((c) => line.chords.some((o) => o.id === c.id))).toBe(false);
  });

  it('parte copiada é independente e ganha o próximo nome livre', () => {
    const src = sec('Primeira Parte', 'verse');
    const copy = copySection(src, ['Primeira Parte', 'Segunda Parte', 'Refrão']);
    expect(copy.label).toBe('Terceira Parte');
    expect(copy.id).not.toBe(src.id);
    expect(linesToContent(copy.lines)).toBe(linesToContent(src.lines));
    expect(copySection(sec('Refrão', 'chorus'), ['Refrão']).label).toBe('Refrão 2');
    expect(copySection(sec('Estrofe 1', 'verse'), ['Estrofe 1', 'Estrofe 2']).label).toBe('Estrofe 3');
    expect(copySection(sec('Oferta', 'other'), ['Oferta']).label).toBe('Oferta 2');
  });

  it('linha de cifra digitada', () => {
    expect(chordsFromText('G  D/F#   Em')?.map((c) => [c.col, c.text])).toEqual([[0, 'G'], [3, 'D/F#'], [10, 'Em']]);
    expect(chordsFromText('g d/f# em')?.map((c) => c.text)).toEqual(['G', 'D/F#', 'Em']);
    expect(chordsFromText('F#O C')?.map((c) => c.text)).toEqual(['F#°', 'C']);
    expect(chordsFromText('Santo é o Senhor')).toBeNull();
    expect(chordsFromText('  ')).toBeNull();
  });
});
