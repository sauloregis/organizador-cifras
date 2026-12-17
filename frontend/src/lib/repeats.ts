// Partes repetidas na hora de tocar: "Refrão, Refrão" vira um Refrão só com "×2", e uma parte
// que volta mais adiante aparece resumida (só o nome), porque a pessoa já leu ela antes.

import type { Section } from './types';

export interface SectionBlock {
  section: Section;
  /** Quantas vezes seguidas a parte é tocada aqui. */
  count: number;
  /** Primeira vez que a parte aparece na música (mostrada inteira). */
  first: boolean;
}

export function groupRepeats(sections: Section[], collapse: boolean): SectionBlock[] {
  const blocks: SectionBlock[] = [];
  const seen = new Set<string>();
  for (const section of sections) {
    const prev = blocks[blocks.length - 1];
    if (collapse && prev && prev.section.id === section.id) {
      prev.count++;
      continue;
    }
    const first = !seen.has(section.id);
    seen.add(section.id);
    blocks.push({ section, count: 1, first: first || !collapse });
  }
  return blocks;
}
