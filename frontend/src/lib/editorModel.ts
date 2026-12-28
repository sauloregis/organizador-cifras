// Modelo usado pelo editor visual: cada parte tem linhas, cada linha tem acordes
// posicionados em colunas sobre a letra. Ids estáveis permitem arrastar os elementos.

import { chordTokens, isChord, parseLines, tokensToString } from './chords';
import type { Section, SectionType } from './types';

export interface EChord {
  id: string;
  col: number;
  text: string;
}

export interface ELine {
  id: string;
  kind: 'music' | 'tab' | 'empty';
  chords: EChord[];
  /** Letra da linha; null = linha só de acordes. */
  lyric: string | null;
  /** Conteúdo bruto de linhas de tablatura. */
  text: string;
}

export interface ESection {
  id: string;
  label: string;
  type: SectionType;
  lines: ELine[];
}

let seq = 0;
export const uid = (prefix: string) => `${prefix}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function contentToLines(content: string): ELine[] {
  const lines = parseLines(content).map((l): ELine => {
    const base = { id: uid('l'), chords: [] as EChord[], lyric: null as string | null, text: '' };
    switch (l.kind) {
      case 'pair':
        return { ...base, kind: 'music', chords: l.chords.map((t) => ({ id: uid('c'), col: t.col, text: t.text })), lyric: l.lyric };
      case 'chords':
        return { ...base, kind: 'music', chords: l.chords.map((t) => ({ id: uid('c'), col: t.col, text: t.text })) };
      case 'lyric':
        return { ...base, kind: 'music', lyric: l.text };
      case 'tab':
        return { ...base, kind: 'tab', text: l.text };
      case 'empty':
        return { ...base, kind: 'empty' };
    }
  });
  while (lines.length && lines[lines.length - 1].kind === 'empty') lines.pop();
  return lines;
}

/** Ordena os acordes e garante pelo menos um espaço entre eles. */
export function normalizeChords(chords: EChord[]): EChord[] {
  const sorted = [...chords].sort((a, b) => a.col - b.col);
  const out: EChord[] = [];
  for (const c of sorted) {
    const prev = out[out.length - 1];
    const min = prev ? prev.col + prev.text.length + 1 : 0;
    out.push(c.col < min ? { ...c, col: min } : c);
  }
  return out;
}

/** Acordes digitados numa linha só ("G  D/F#  Em"), nas colunas em que foram escritos; null se algo não for acorde. */
export function chordsFromText(text: string): EChord[] | null {
  const source = text.trim();
  if (!source) return null;
  // no celular é comum sair "g d em"
  const tokens = chordTokens(source) ?? chordTokens(source.replace(/(^|[\s/])([a-g])/g, (_, before, c) => before + c.toUpperCase()));
  return tokens && normalizeChords(tokens.map((t) => ({ id: uid('c'), col: t.col, text: t.text })));
}

/** Cópia dos acordes com ids novos, nas mesmas colunas. */
export const copyChords = (chords: EChord[]): EChord[] => chords.map((c) => ({ ...c, id: uid('c') }));

export const copyLine = (l: ELine): ELine => ({ ...l, id: uid('l'), chords: copyChords(l.chords) });

/** Cópia de uma parte inteira. O nome muda: duas partes com o mesmo nome se confundem no modo Texto. */
export function copySection(s: ESection, taken: string[]): ESection {
  return { ...s, id: uid('s'), label: copyLabel(s, taken), lines: s.lines.map(copyLine) };
}

/** "Primeira Parte" → "Segunda Parte"; "Refrão" → "Refrão 2"; "Estrofe 1" → "Estrofe 2" (o próximo livre). */
function copyLabel({ label, type }: ESection, taken: string[]): string {
  const name = label.trim();
  if (!name || ORDINALS.some((o) => `${o} parte`.toLowerCase() === name.toLowerCase())) return defaultLabel(name ? 'verse' : type, taken);
  const used = new Set(taken.map((t) => t.trim().toLowerCase()));
  const numbered = /^(.*\S)\s+(\d+)$/.exec(name);
  const base = numbered ? numbered[1] : name;
  for (let n = numbered ? Number(numbered[2]) + 1 : 2; ; n++) if (!used.has(`${base} ${n}`.toLowerCase())) return `${base} ${n}`;
}

export function linesToContent(lines: ELine[]): string {
  const out: string[] = [];
  for (const l of lines) {
    if (l.kind === 'empty') out.push('');
    else if (l.kind === 'tab') out.push(l.text);
    else {
      const chords = normalizeChords(l.chords);
      if (chords.length) out.push(tokensToString(chords.map((c) => ({ col: c.col, text: c.text, chord: isChord(c.text) }))));
      if (l.lyric !== null) out.push(l.lyric);
      if (!chords.length && l.lyric === null) out.push('');
    }
  }
  return out.join('\n').replace(/\n+$/, '');
}

export function sectionsToModel(sections: Section[]): ESection[] {
  return sections.map((s) => ({ id: s.id, label: s.label, type: s.type, lines: contentToLines(s.content) }));
}

export function modelToSections(model: ESection[]): Section[] {
  return model.map((s) => ({ id: s.id, label: s.label, type: s.type, content: linesToContent(s.lines) }));
}

export function isEmptySection(s: ESection): boolean {
  return s.lines.every((l) => l.kind === 'empty' || (l.kind === 'music' && !l.chords.length && !l.lyric?.trim()));
}

const ORDINALS = ['Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta'];
const BASE_LABEL: Record<SectionType, string> = {
  intro: 'Intro',
  verse: 'Parte',
  prechorus: 'Pré-Refrão',
  chorus: 'Refrão',
  bridge: 'Ponte',
  instrumental: 'Solo',
  tag: 'Tag',
  outro: 'Final',
  other: 'Outra',
};

/** Nome padrão (sem repetir) para uma parte do tipo indicado. */
export function defaultLabel(type: SectionType, taken: string[]): string {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  if (type === 'verse') {
    for (const o of ORDINALS) if (!used.has(`${o} parte`.toLowerCase())) return `${o} Parte`;
  }
  const base = BASE_LABEL[type];
  if (!used.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) if (!used.has(`${base} ${n}`.toLowerCase())) return `${base} ${n}`;
}
