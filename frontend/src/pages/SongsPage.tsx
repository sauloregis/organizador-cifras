import { useRef, useState } from 'react';
import { readPdf } from '../lib/pdfImport';
import type { ImportState } from './SongEditPage';
import type { PdfBatchState } from './PdfBatchPage';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { searchSongs } from '../lib/songSearch';
import { SearchSnippet } from '../components/SearchSnippet';
import { PageHeader, useCanEditNow } from '../components/Layout';
import { Icon } from '../components/Icon';
import { tell } from '../components/Dialogs';
import { songStats, statsText } from '../lib/songStats';
import { MAJOR_KEYS, MINOR_KEYS } from '../lib/chords';
import { displayTitle } from '../lib/util';

export function SongsPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [keyFilter, setKeyFilter] = useState('');
  const [artistFilter, setArtistFilter] = useState('');
  const { allowed, canEditNow } = useCanEditNow();
  const pdfInput = useRef<HTMLInputElement>(null);

  const onPdf = async (files: File[]) => {
    if (files.length > 1) {
      const state: PdfBatchState = { files };
      navigate('/musicas/importar-pdf', { state });
      return;
    }
    const file = files[0];
    if (!file) return;
    setBusy(true);
    try {
      const r = await readPdf(file);
      if (!r.text.trim()) {
        await tell('Se o PDF for uma foto ou digitalização, não dá para ler as cifras.', 'Não encontrei texto neste PDF');
        return;
      }
      const state: ImportState = { importText: r.text, title: r.title, artist: r.artist };
      navigate('/musicas/nova', { state });
    } catch (e) {
      await tell((e as Error).message, 'Não consegui ler este PDF');
    } finally {
      setBusy(false);
    }
  };
  const songs = useLiveQuery(() => db.songs.toArray(), []);
  const setlists = useLiveQuery(() => db.setlists.toArray(), []);
  const stats = songStats(setlists ?? []);
  const keyOrder = [...MAJOR_KEYS, ...MINOR_KEYS];
  const keys = [...new Set((songs ?? []).map((s) => s.key).filter(Boolean))].sort(
    (a, b) => (keyOrder.indexOf(a) + 1 || 99) - (keyOrder.indexOf(b) + 1 || 99),
  );
  const artists = [...new Set((songs ?? []).map((s) => s.artist?.trim()).filter((a): a is string => !!a))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  );
  const filtering = !!keyFilter || !!artistFilter;
  const list = searchSongs(songs ?? [], q).filter(
    ({ song }) => (!keyFilter || song.key === keyFilter) && (!artistFilter || song.artist?.trim() === artistFilter),
  );

  return (
    <>
      <PageHeader title="Músicas">
        {allowed && (
        <>
        <button className="btn sm" onClick={() => pdfInput.current?.click()} disabled={busy || !canEditNow}>
          <Icon name="pdf" size={18} /> {busy ? 'Lendo…' : 'PDF'}
        </button>
        <input
          ref={pdfInput}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          onChange={(e) => {
            onPdf([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        <button className="btn primary sm" onClick={() => navigate('/musicas/nova')} disabled={!canEditNow}>
          <Icon name="plus" size={18} /> Nova
        </button>
        </>
        )}
      </PageHeader>
      <input
        className="search"
        type="search"
        placeholder="Buscar por nome, artista ou trecho da letra"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {!!songs?.length && (keys.length > 1 || artists.length > 1) && (
        <div className="filters" role="group" aria-label="Filtros">
          {keys.length > 1 && (
            <label className={`filter-chip${keyFilter ? ' on' : ''}`}>
              <span>{keyFilter ? `Tom ${keyFilter}` : 'Tom'}</span>
              <Icon name="chevronDown" size={16} />
              <select value={keyFilter} onChange={(e) => setKeyFilter(e.target.value)} aria-label="Filtrar por tom">
                <option value="">Todos os tons</option>
                {keys.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
          )}
          {artists.length > 1 && (
            <label className={`filter-chip${artistFilter ? ' on' : ''}`}>
              <span>{artistFilter || 'Artista'}</span>
              <Icon name="chevronDown" size={16} />
              <select value={artistFilter} onChange={(e) => setArtistFilter(e.target.value)} aria-label="Filtrar por artista">
                <option value="">Todos os artistas</option>
                {artists.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          )}
          {filtering && (
            <button
              className="filter-clear"
              onClick={() => {
                setKeyFilter('');
                setArtistFilter('');
              }}
            >
              Limpar
            </button>
          )}
          <span className="muted small filter-count">{list.length} música{list.length === 1 ? '' : 's'}</span>
        </div>
      )}
      {songs && songs.length === 0 && (
        <div className="empty-state">
          <p>Nenhuma música ainda.</p>
          {allowed && (
            <p className="muted small">
              Toque em <b>Nova</b> e cole a cifra (por exemplo, copiada do Cifra Club), ou em <b>PDF</b> para importar um ou
              vários arquivos de uma vez.
            </p>
          )}
        </div>
      )}
      {!!songs?.length && (q.trim() || filtering) && list.length === 0 && (
        <p className="muted small center">
          {filtering ? 'Nenhuma música com esses filtros.' : 'Nada encontrado no nome, no artista nem na letra.'}
        </p>
      )}
      <ul className="list">
        {list.map(({ song: s, snippet }) => (
          <li key={s.id}>
            <Link to={`/musicas/${s.id}`} className="list-row">
              <div className="grow">
                <div className="row-title">{displayTitle(s.title)}</div>
                {s.artist && <div className="muted small">{s.artist}</div>}
                {snippet ? <SearchSnippet snippet={snippet} /> : <div className="stats-line">{statsText(stats.get(s.id))}</div>}
              </div>
              {s.key && <span className="pill">{s.key}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
