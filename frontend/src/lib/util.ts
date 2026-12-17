export function normalizeSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function byTitle<T extends { title: string }>(a: T, b: T) {
  return a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
}

function toISO(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Próximo domingo (ou hoje, se for domingo). */
export function nextSunday(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return toISO(d);
}

export function formatDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** "há 5 min", "há 2 h", "ontem"... */
export function timeAgo(ms: number): string {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'agora há pouco';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

export function todayISO(): string {
  return toISO(new Date());
}

/** Dias inteiros de hoje até a data (negativo = já passou). */
export function daysUntil(iso: string, today = todayISO()): number {
  const [y, m, d] = iso.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
}

/** "Domingo, 20 de dezembro" */
export function formatLongDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const s = new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "hoje", "amanhã", "daqui a 4 dias", "ontem", "há 3 semanas"… */
export function relativeDay(iso: string, today = todayISO()): string {
  const n = daysUntil(iso, today);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  if (n > 1) return n < 14 ? `daqui a ${n} dias` : `daqui a ${Math.round(n / 7)} semanas`;
  const p = -n;
  if (p < 14) return `há ${p} dias`;
  if (p < 60) return `há ${Math.round(p / 7)} semanas`;
  if (p < 365) return `há ${Math.round(p / 30)} meses`;
  const anos = Math.round(p / 365);
  return anos === 1 ? 'há 1 ano' : `há ${anos} anos`;
}

// ---------------------------------------------------------------------------
// Títulos: só a primeira letra maiúscula ("230 ADORAÇÃO" → "230 Adoração"),
// mantendo maiúsculos os nomes de Deus e nomes próprios comuns nos louvores.

const PROPER = new Map(
  [
    'Deus', 'Jesus', 'Cristo', 'Senhor', 'Pai', 'Espírito', 'Emanuel', 'Messias', 'Jeová', 'Javé', 'Yeshua', 'Yahweh',
    'Cordeiro', 'Salvador', 'Redentor', 'Altíssimo', 'Onipotente', 'Rei', 'Aba', 'Adonai', 'Elohim',
    'Belém', 'Sião', 'Israel', 'Jerusalém', 'Calvário', 'Gólgota', 'Getsêmani', 'Galileia',
    'Jordão', 'Canaã', 'Nazaré', 'Maria', 'José', 'Davi', 'Abraão', 'Moisés', 'Elias', 'Pedro', 'Paulo', 'Natal',
    'Páscoa', 'Bíblia', 'Trindade', 'Verbo',
  ].map((w) => [w.toLocaleLowerCase('pt-BR'), w]),
);

const upperFirst = (w: string) => {
  const i = w.search(/\p{L}/u);
  return i < 0 ? w : w.slice(0, i) + w[i].toLocaleUpperCase('pt-BR') + w.slice(i + 1);
};

export function displayTitle(title: string): string {
  if (!title) return title;
  let firstDone = false;
  let prev = '';
  return title
    .split(/(\s+)/)
    .map((tok) => {
      if (!tok.trim()) return tok;
      // tom e compasso que alguns hinários põem no título ("G", "F#m", "4/4") ficam como estão
      if (/^[A-G][#b]?m?\d?[.,;:]?$/.test(tok) && !/^[AE][.,;:]?$/.test(tok) && firstDone) {
        prev = '';
        return tok;
      }
      const lower = tok.toLocaleLowerCase('pt-BR');
      const core = lower.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
      let out = lower;
      if (PROPER.has(core) || (prev === 'espírito' && core === 'santo')) out = upperFirst(lower);
      else if (!firstDone && core) out = upperFirst(lower);
      if (core) firstDone = true;
      prev = core;
      return out;
    })
    .join('');
}
