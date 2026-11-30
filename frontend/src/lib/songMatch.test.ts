import { describe, expect, it } from 'vitest';
import { findSameSong, sameSong } from './songMatch';
import { songFromImport, titleFromFileName } from './pdfBatch';

describe('sameSong', () => {
  it('ignora acentos, maiúsculas e pontuação', () => {
    expect(sameSong({ title: 'Grande é o Senhor!' }, { title: 'grande e o senhor' })).toBe(true);
  });
  it('artista diferente é outra música', () => {
    expect(sameSong({ title: 'Santo', artist: 'Fulano' }, { title: 'Santo', artist: 'Ciclano' })).toBe(false);
  });
  it('sem artista em um dos lados conta como repetida', () => {
    expect(sameSong({ title: 'Santo', artist: 'Fulano' }, { title: 'Santo' })).toBe(true);
  });
  it('nome vazio nunca é repetido', () => {
    expect(sameSong({ title: ' ' }, { title: '' })).toBe(false);
  });
  it('findSameSong pula a própria música', () => {
    const songs = [{ id: '1', title: 'Santo' }];
    expect(findSameSong(songs, { title: 'santo' }, '1')).toBeUndefined();
    expect(findSameSong(songs, { title: 'santo' })?.id).toBe('1');
  });
});

describe('songFromImport', () => {
  it('usa o nome do arquivo quando o PDF não traz o título', () => {
    expect(titleFromFileName('Grande_e_o_Senhor.PDF')).toBe('Grande e o Senhor');
    const s = songFromImport('Tom: G\n\n[Refrão]\nG     D\nLinha do refrão', 'Minha_Musica.pdf');
    expect(s.title).toBe('Minha Musica');
    expect(s.key).toBe('G');
    expect(s.sections).toHaveLength(1);
    expect(s.arrangement).toEqual([s.sections[0].id]);
  });
  it('prefere título e artista lidos do PDF', () => {
    const s = songFromImport('[Verso]\nC\nletra', 'x.pdf', 'Santo', 'Fulano');
    expect(s.title).toBe('Santo');
    expect(s.artist).toBe('Fulano');
  });
});
