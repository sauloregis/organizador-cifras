// Transforma o texto lido de um PDF numa música pronta para salvar (mesma lógica do editor).

import { newId } from './db';
import { parseSongText } from './songText';
import { autoSection, hasSectionHeaders } from './autoSection';
import type { Song } from './types';

/** Nome do arquivo sem ".pdf" e sem "_" — usado quando o PDF não traz o nome da música. */
export function titleFromFileName(name: string): string {
  return name
    .replace(/\.pdf$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function songFromImport(raw: string, fileName: string, title?: string, artist?: string): Song {
  const hint = title || titleFromFileName(fileName);
  const text = hasSectionHeaders(raw) ? raw : autoSection(raw, hint);
  const p = parseSongText(text);
  const sections = p.sections.filter((s) => s.content.trim());
  const ids = new Set(sections.map((s) => s.id));
  const arrangement = p.order.filter((x) => ids.has(x));
  const now = Date.now();
  return {
    id: newId(),
    title: (title || p.titleGuess || hint || 'Sem título').trim(),
    artist: (artist || p.artistGuess)?.trim() || undefined,
    key: p.key ?? '',
    bpm: p.bpm,
    beatsPerBar: 4,
    sections,
    arrangement: arrangement.length ? arrangement : sections.map((s) => s.id),
    createdAt: now,
    updatedAt: now,
    version: 0,
  };
}
