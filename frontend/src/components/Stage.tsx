import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Song } from '../lib/types';
import { setPrefs, usePrefs } from '../lib/prefs';
import { baseScrollSpeed, useAutoScroll, useWakeLock } from '../lib/hooks';
import { SongBody } from './SongBody';
import { KeyPicker } from './KeyPicker';
import { DisplaySheet } from './DisplaySheet';
import { Sheet } from './Dialogs';
import { Icon } from './Icon';
import { displayTitle } from '../lib/util';

export interface StageEntry {
  id: string;
  song: Song;
  toKey?: string;
  arrangement?: string[];
  notes?: string;
}

interface Props {
  title: string;
  entries: StageEntry[];
  onBack: () => void;
  onKeyChange?: (index: number, key: string) => void;
  actions?: ReactNode;
}

const TOOLBAR_H = 52;
/** Deslize mínimo (px) para trocar de música. */
const SWIPE = 70;

/**
 * Modo de apresentação: uma música por vez. Barra de baixo com anterior/próxima e a rolagem
 * automática (nada flutua por cima da letra); deslizar para os lados também troca de música.
 * A música atual fica no endereço (?m=2), então voltar da edição cai no mesmo lugar.
 */
export function Stage({ title, entries, onBack, onKeyChange, actions }: Props) {
  const prefs = usePrefs();
  const [params, setParams] = useSearchParams();
  const [showList, setShowList] = useState(false);
  const [showDisplay, setShowDisplay] = useState(false);
  const multi = entries.length > 1;
  const current = Math.min(Math.max(0, (Number(params.get('m')) || 1) - 1), Math.max(0, entries.length - 1));
  const entry = entries[current];
  const next = entries[current + 1];
  useWakeLock();

  const speed = useCallback(() => {
    const song = entries[current]?.song;
    if (!song) return 30;
    const factor = prefs.scrollFactor[song.id] ?? 1;
    return baseScrollSpeed(song.bpm, song.beatsPerBar, prefs.fontSize, prefs.showChords) * factor;
  }, [entries, current, prefs]);
  const { playing, toggle, stop } = useAutoScroll(speed);

  const goTo = useCallback(
    (i: number) => {
      if (i < 0 || i >= entries.length || i === current) return;
      stop();
      setParams((p) => {
        const n = new URLSearchParams(p);
        n.set('m', String(i + 1));
        return n;
      }, { replace: true });
      window.scrollTo(0, 0);
      setShowList(false);
    },
    [entries.length, current, setParams, stop],
  );

  // Pedal Bluetooth / teclado: espaço = rolagem; ↓/PageDown = desce uma tela (no fim, próxima música);
  // ←/→ = música anterior/próxima.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const page = (window.innerHeight - TOOLBAR_H) * 0.75;
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      if (e.key === ' ') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(current + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(current - 1);
      } else if (e.key === 'PageDown' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (atEnd) goTo(current + 1);
        else window.scrollBy({ top: page, behavior: 'smooth' });
      } else if (e.key === 'PageUp' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (window.scrollY <= 0) goTo(current - 1);
        else window.scrollBy({ top: -page, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, goTo, current]);

  // Deslizar o dedo para os lados troca de música (não vale em linhas de tablatura, que rolam de lado).
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (!multi || e.touches.length !== 1 || target.closest('.ln.tab, select, input, button')) {
      touch.current = null;
      return;
    }
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - start.t < 700) {
      goTo(dx < 0 ? current + 1 : current - 1);
    }
  };

  const factor = entry ? (prefs.scrollFactor[entry.song.id] ?? 1) : 1;
  const changeFactor = (mult: number) => {
    if (!entry) return;
    const id = entry.song.id;
    const nextFactor = Math.min(4, Math.max(0.2, Math.round(factor * mult * 100) / 100));
    setPrefs((p) => ({ scrollFactor: { ...p.scrollFactor, [id]: nextFactor } }));
  };

  if (!entry) return null;
  const { song } = entry;

  return (
    <div className="stage" style={{ ['--fs' as string]: `${prefs.fontSize}px` }}>
      <header className="toolbar">
        <button className="icon-btn" onClick={() => (stop(), onBack())} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <button className="toolbar-title" onClick={() => multi && setShowList(true)} disabled={!multi}>
          <strong>{displayTitle(song.title)}</strong>
          {multi && (
            <small>
              {current + 1} de {entries.length} · {title}
            </small>
          )}
        </button>
        <button className="icon-btn" onClick={() => setShowDisplay(true)} aria-label="Exibição: tamanho da letra e cifras">
          <Icon name="type" />
        </button>
        {multi && (
          <button className="icon-btn" onClick={() => setShowList(true)} aria-label="Lista de músicas">
            <Icon name="list" />
          </button>
        )}
        {actions}
      </header>

      <main className="stage-body" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <article key={entry.id} className="stage-song">
          <div className="song-head">
            <div className="song-head-title">
              {multi && <span className="num">{current + 1}</span>}
              <div>
                <h2>{displayTitle(song.title)}</h2>
                {song.artist && <small className="muted">{song.artist}</small>}
              </div>
            </div>
            <div className="song-head-meta">
              {prefs.showChords && onKeyChange && song.key ? (
                <KeyPicker compact originalKey={song.key} value={entry.toKey} onChange={(k) => onKeyChange(current, k)} />
              ) : (
                song.key && <span className="pill">Tom {entry.toKey || song.key}</span>
              )}
              {song.bpm ? <span className="pill">{song.bpm} bpm</span> : null}
            </div>
          </div>
          {entry.notes && <p className="item-notes">{entry.notes}</p>}
          <SongBody
            song={song}
            toKey={entry.toKey}
            arrangement={entry.arrangement}
            showChords={prefs.showChords}
            showLabels={prefs.showSectionLabels}
            collapseRepeats={prefs.collapseRepeats}
          />
        </article>
        {multi && (
          <div className="stage-end">
            {next ? (
              <button className="next-card" onClick={() => goTo(current + 1)}>
                <span className="grow">
                  <small>Próxima música</small>
                  <strong>{displayTitle(next.song.title)}</strong>
                </span>
                <span className="pill">{next.toKey || next.song.key}</span>
                <Icon name="next" />
              </button>
            ) : (
              <p className="muted">Fim do repertório 🙌</p>
            )}
          </div>
        )}
      </main>

      <nav className="stage-bar" aria-label="Controles">
        {multi && (
          <button className="icon-btn" onClick={() => goTo(current - 1)} disabled={current === 0} aria-label="Música anterior">
            <Icon name="back" />
          </button>
        )}
        <div className="stage-bar-mid">
          {playing ? (
            <div className="speed-ctrl">
              <button className="icon-btn" onClick={() => changeFactor(1 / 1.15)} aria-label="Mais devagar">
                <Icon name="minus" />
              </button>
              <span className="speed">
                <small>velocidade</small>
                {factor.toFixed(2).replace(/\.?0+$/, '')}×
              </span>
              <button className="icon-btn" onClick={() => changeFactor(1.15)} aria-label="Mais rápido">
                <Icon name="plus" />
              </button>
            </div>
          ) : multi ? (
            <button className="stage-bar-next" onClick={() => (next ? goTo(current + 1) : setShowList(true))}>
              <small>
                {current + 1} de {entries.length}
              </small>
              <span>{next ? `Próxima: ${displayTitle(next.song.title)}` : 'Última música'}</span>
            </button>
          ) : (
            <span className="muted small">Rolagem automática</span>
          )}
        </div>
        <button className={`fab${playing ? ' on' : ''}`} onClick={toggle} aria-label={playing ? 'Pausar rolagem' : 'Rolar automaticamente'}>
          <Icon name={playing ? 'pause' : 'play'} size={24} />
        </button>
        {multi && (
          <button className="icon-btn" onClick={() => goTo(current + 1)} disabled={!next} aria-label="Próxima música">
            <Icon name="next" />
          </button>
        )}
      </nav>

      {showDisplay && <DisplaySheet onClose={() => setShowDisplay(false)} />}

      {showList && (
        <Sheet title={title} onClose={() => setShowList(false)}>
          <ol className="jump-list">
            {entries.map((e, i) => (
              <li key={e.id}>
                <button
                  className={i === current ? 'on' : ''}
                  onClick={() => {
                    setShowList(false);
                    goTo(i);
                  }}
                >
                  <span className="num">{i + 1}</span>
                  <span className="grow">{displayTitle(e.song.title)}</span>
                  <span className="pill">{e.toKey || e.song.key}</span>
                </button>
              </li>
            ))}
          </ol>
        </Sheet>
      )}
    </div>
  );
}
