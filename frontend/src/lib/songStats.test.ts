import { describe, expect, it } from 'vitest';
import { songStats, statsText } from './songStats';
import { daysUntil, formatLongDate, relativeDay } from './util';
import type { Setlist } from './types';

const sl = (date: string, ...songIds: string[]): Setlist => ({
  id: date,
  name: 'Culto',
  date,
  items: songIds.map((songId, i) => ({ id: `${date}-${i}`, songId })),
  createdAt: 0,
  updatedAt: 0,
  version: 1,
});

const TODAY = '2026-12-17';

describe('datas', () => {
  it('conta os dias e escreve por extenso', () => {
    expect(daysUntil('2026-12-20', TODAY)).toBe(3);
    expect(relativeDay('2026-12-17', TODAY)).toBe('hoje');
    expect(relativeDay('2026-12-18', TODAY)).toBe('amanhã');
    expect(relativeDay('2026-12-20', TODAY)).toBe('daqui a 3 dias');
    expect(relativeDay('2026-11-26', TODAY)).toBe('há 3 semanas');
    expect(formatLongDate('2026-12-20')).toBe('Domingo, 20 de dezembro');
  });
});

describe('songStats', () => {
  const stats = songStats([sl('2026-11-29', 'a', 'b'), sl('2026-12-13', 'a'), sl('2026-12-20', 'b', 'b')], TODAY);

  it('acha a última vez tocada, o próximo repertório e quantos repertórios', () => {
    expect(stats.get('a')).toEqual({ lastPlayed: '2026-12-13', setlists: 2 });
    expect(stats.get('b')).toEqual({ lastPlayed: '2026-11-29', nextPlanned: '2026-12-20', setlists: 2 });
  });

  it('resume em texto', () => {
    expect(statsText(stats.get('a'), TODAY)).toBe('Tocada há 4 dias · em 2 repertórios');
    expect(statsText(stats.get('b'), TODAY)).toBe('No repertório de 20/12 · tocada há 3 semanas · em 2 repertórios');
    expect(statsText(undefined, TODAY)).toBe('Ainda não entrou em repertório');
  });
});
