// Uso de cada música nos repertórios: ajuda a não repetir sempre as mesmas.

import { daysUntil, relativeDay, todayISO } from './util';
import type { Setlist } from './types';

export interface SongStats {
  /** Data (AAAA-MM-DD) do último repertório que já passou com esta música. */
  lastPlayed?: string;
  /** Próximo repertório (hoje ou depois) com esta música. */
  nextPlanned?: string;
  /** Em quantos repertórios a música aparece (passados e futuros). */
  setlists: number;
}

export function songStats(setlists: readonly Setlist[], today = todayISO()): Map<string, SongStats> {
  const map = new Map<string, SongStats>();
  for (const sl of setlists) {
    const ids = new Set(sl.items.map((i) => i.songId));
    const past = daysUntil(sl.date, today) < 0;
    for (const id of ids) {
      const st = map.get(id) ?? { setlists: 0 };
      st.setlists++;
      if (past && (!st.lastPlayed || sl.date > st.lastPlayed)) st.lastPlayed = sl.date;
      if (!past && (!st.nextPlanned || sl.date < st.nextPlanned)) st.nextPlanned = sl.date;
      map.set(id, st);
    }
  }
  return map;
}

/** Texto curto para a lista: "no repertório de amanhã", "tocada há 3 semanas", "nunca tocada". */
export function statsText(st: SongStats | undefined, today = todayISO()): string {
  if (!st) return 'Ainda não entrou em repertório';
  const parts: string[] = [];
  if (st.nextPlanned) parts.push(`no repertório de ${daysUntil(st.nextPlanned, today) <= 1 ? relativeDay(st.nextPlanned, today) : formatShort(st.nextPlanned)}`);
  if (st.lastPlayed) parts.push(`tocada ${relativeDay(st.lastPlayed, today)}`);
  else if (!st.nextPlanned) parts.push('nunca tocada');
  if (st.setlists > 1) parts.push(`em ${st.setlists} repertórios`);
  const s = parts.join(' · ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatShort(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d}/${String(m).padStart(2, '0')}`;
}
