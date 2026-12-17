import { describe, expect, it } from 'vitest';
import { displayTitle } from './util';

describe('displayTitle', () => {
  it('caixa alta vira só a primeira maiúscula', () => {
    expect(displayTitle('230 ADORAÇÃO. G 4/4')).toBe('230 Adoração. G 4/4');
    expect(displayTitle('GRANDE É O SENHOR')).toBe('Grande é o Senhor');
  });
  it('títulos escritos normalmente também', () => {
    expect(displayTitle('Santo É o Teu Nome')).toBe('Santo é o teu nome');
    expect(displayTitle('Luz Da Manhã')).toBe('Luz da manhã');
  });
  it('mantém Deus, Jesus e nomes próprios', () => {
    expect(displayTitle('GRATO A DEUS')).toBe('Grato a Deus');
    expect(displayTitle('Vem, Espírito Santo')).toBe('Vem, Espírito Santo');
    expect(displayTitle('NOITE FELIZ EM BELÉM')).toBe('Noite feliz em Belém');
    expect(displayTitle('o nome de jesus')).toBe('O nome de Jesus');
    expect(displayTitle('Jesus, Cristo')).toBe('Jesus, Cristo');
  });
  it('artigos "a" e "e" não são confundidos com tom', () => {
    expect(displayTitle('DEUS É A FORÇA E A LUZ')).toBe('Deus é a força e a luz');
  });
  it('vazio e números', () => {
    expect(displayTitle('')).toBe('');
    expect(displayTitle('Salmo 23')).toBe('Salmo 23');
    expect(displayTitle('“Tu És Fiel”')).toBe('“Tu és fiel”');
  });
});
