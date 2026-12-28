import { memo, useMemo, useState } from 'react';
import {
  buildSegments,
  parseLines,
  prefersFlats,
  semitonesBetween,
  tokensToString,
  transposeTokens,
  type Line,
} from '../lib/chords';
import type { Section, Song } from '../lib/types';
import { resolveArrangement } from '../lib/songText';
import { groupRepeats } from '../lib/repeats';

interface Props {
  song: Song;
  /** Tom em que deve aparecer (vazio = original). */
  toKey?: string;
  arrangement?: string[];
  showChords: boolean;
  showLabels: boolean;
  /** "Refrão, Refrão" vira "Refrão ×2"; parte que volta depois aparece só com o nome (toque para abrir). */
  collapseRepeats?: boolean;
}

/** Corpo da música: seções na ordem do arranjo, já transpostas. */
export const SongBody = memo(function SongBody({ song, toKey, arrangement, showChords, showLabels, collapseRepeats = false }: Props) {
  const blocks = groupRepeats(resolveArrangement(song, arrangement), collapseRepeats);
  const target = toKey || song.key;
  const semis = semitonesBetween(song.key, target);
  const flats = prefersFlats(target);

  return (
    <div className="song-body">
      {blocks.map((b, i) =>
        b.first ? (
          <SectionView
            key={i}
            section={b.section}
            count={b.count}
            semis={semis}
            flats={flats}
            showChords={showChords}
            showLabel={showLabels}
          />
        ) : (
          <RepeatView key={i} section={b.section} count={b.count} semis={semis} flats={flats} showChords={showChords} />
        ),
      )}
    </div>
  );
});

/** Parte que já apareceu antes: só o nome; tocando, abre a parte inteira. */
function RepeatView({
  section,
  count,
  semis,
  flats,
  showChords,
}: {
  section: Section;
  count: number;
  semis: number;
  flats: boolean;
  showChords: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`repeat t-${section.type}${open ? ' open' : ''}`}>
      <button type="button" className="repeat-chip" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="repeat-icon" aria-hidden>
          ↻
        </span>
        <span className="repeat-name">{section.label}</span>
        {count > 1 && <span className="repeat-count">×{count}</span>}
        <span className="repeat-hint">{open ? 'fechar' : 'ver'}</span>
      </button>
      {open && <SectionView section={section} count={1} semis={semis} flats={flats} showChords={showChords} showLabel={false} />}
    </div>
  );
}

const SectionView = memo(function SectionView({
  section,
  count,
  semis,
  flats,
  showChords,
  showLabel,
}: {
  section: Section;
  count: number;
  semis: number;
  flats: boolean;
  showChords: boolean;
  showLabel: boolean;
}) {
  const lines = useMemo(() => {
    const parsed = parseLines(section.content);
    return showChords ? parsed : lyricsOnly(parsed);
  }, [section.content, showChords]);

  if (!showChords && lines.length === 0) return null;

  return (
    <section className={`sec t-${section.type}`}>
      {(showLabel || count > 1) && (
        <div className="sec-label">
          {showLabel && section.label}
          {count > 1 && <span className="sec-count">×{count}</span>}
        </div>
      )}
      <div className="sec-lines">
        {lines.map((line, i) => (
          <LineView key={i} line={line} semis={semis} flats={flats} />
        ))}
      </div>
    </section>
  );
});

function lyricsOnly(lines: Line[]): Line[] {
  const out: Line[] = [];
  for (const l of lines) {
    if (l.kind === 'pair') out.push({ kind: 'lyric', text: l.lyric.trim() });
    else if (l.kind === 'lyric') out.push({ kind: 'lyric', text: l.text.trim() });
    else if (l.kind === 'empty' && out.length && out[out.length - 1].kind !== 'empty') out.push(l);
  }
  while (out.length && out[out.length - 1].kind === 'empty') out.pop();
  return out;
}

function LineView({ line, semis, flats }: { line: Line; semis: number; flats: boolean }) {
  switch (line.kind) {
    case 'empty':
      return <div className="ln empty" />;
    case 'lyric':
      return <div className="ln lyric">{line.text}</div>;
    case 'tab':
      return <div className="ln tab">{line.text}</div>;
    case 'chords':
      return <div className="ln chords">{tokensToString(transposeTokens(line.chords, semis, flats))}</div>;
    case 'pair': {
      const segments = buildSegments(transposeTokens(line.chords, semis, flats), line.lyric);
      return (
        <div className="ln pair">
          {segments.map((seg, i) =>
            seg.type === 'space' ? (
              <span key={i} className="gap">
                {seg.text}
              </span>
            ) : seg.type === 'tail' ? (
              <span key={i} className="p tail">
                <span className="c">{seg.chords}</span>
                <span className="l" />
              </span>
            ) : (
              <span key={i} className="w">
                {seg.parts.map((p, j) => (
                  <span key={j} className="p">
                    <span className="c">{p.chord ?? ''}</span>
                    <span className="l">{p.text}</span>
                  </span>
                ))}
              </span>
            ),
          )}
        </div>
      );
    }
  }
}
