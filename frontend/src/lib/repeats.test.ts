import { describe, expect, it } from 'vitest';
import { groupRepeats } from './repeats';
import type { Section } from './types';

const s = (id: string): Section => ({ id, label: id, type: 'verse', content: id });
const summary = (sections: Section[], collapse: boolean) =>
  groupRepeats(sections, collapse).map((b) => `${b.section.id}${b.count > 1 ? `×${b.count}` : ''}${b.first ? '' : '(resumo)'}`);

describe('groupRepeats', () => {
  const song = [s('v'), s('c'), s('c'), s('v'), s('c'), s('b'), s('c'), s('c'), s('c')];

  it('junta repetições seguidas e resume as partes que voltam', () => {
    expect(summary(song, true)).toEqual(['v', 'c×2', 'v(resumo)', 'c(resumo)', 'b', 'c×3(resumo)']);
  });

  it('sem resumir, mostra tudo como está', () => {
    expect(summary(song, false)).toEqual(['v', 'c', 'c', 'v', 'c', 'b', 'c', 'c', 'c']);
  });
});
