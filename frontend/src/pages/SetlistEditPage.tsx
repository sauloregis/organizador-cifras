import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ApiError } from '../lib/api';
import { db, newId } from '../lib/db';
import { errorText, removeSetlist, updateSetlist } from '../lib/repo';
import { shareAppLink } from '../lib/share';
import { setlistFromServer } from '../lib/sync';
import { searchSongs } from '../lib/songSearch';
import { SearchSnippet } from '../components/SearchSnippet';
import type { Setlist, SetlistItem, Song } from '../lib/types';
import { PageHeader, useCanEditNow } from '../components/Layout';
import { KeyPicker } from '../components/KeyPicker';
import { ArrangementEditor } from '../components/ArrangementEditor';
import { Icon } from '../components/Icon';
import { SortableList } from '../components/SortableList';
import { ask, tell, toast } from '../components/Dialogs';
import { songStats, statsText, type SongStats } from '../lib/songStats';
import { displayTitle, formatLongDate, relativeDay } from '../lib/util';

const sameOrder = (a?: string[], b?: string[]) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);

type SaveState = { kind: 'saved' | 'saving' } | { kind: 'error'; message: string };

export function SetlistEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { allowed, canEditNow } = useCanEditNow();
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  const [picking, setPicking] = useState(false);
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [editInfo, setEditInfo] = useState(false);
  const allSetlists = useLiveQuery(() => db.setlists.toArray(), []);
  const [save, setSave] = useState<SaveState>({ kind: 'saved' });
  const songs = useLiveQuery(() => db.songs.toArray(), []);
  const songMap = new Map((songs ?? []).map((s) => [s.id, s]));
  const stored = useLiveQuery(() => db.setlists.get(id!).then((s) => s ?? null), [id]);

  // Salvamento automático: as alterações esperam um pouco e vão para o servidor uma de cada vez,
  // sempre com a versão mais recente (senão o servidor acusaria conflito com a nossa própria gravação).
  const pending = useRef<Setlist | null>(null);
  const saving = useRef<Promise<void> | null>(null);
  const version = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  // Carrega e acompanha alterações feitas por outras pessoas (chegam pela sincronização).
  useEffect(() => {
    if (!stored) return;
    if (!setlist || (stored.version > version.current && !pending.current && !saving.current)) {
      version.current = stored.version;
      setSetlist(stored);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored]);

  const flush = async (): Promise<void> => {
    window.clearTimeout(timer.current);
    if (saving.current) await saving.current;
    const s = pending.current;
    if (!s) return;
    pending.current = null;
    setSave({ kind: 'saving' });
    let failed = false;
    saving.current = (async () => {
      try {
        const saved = await updateSetlist({ ...s, version: version.current });
        version.current = saved.version;
        if (!pending.current) setSave({ kind: 'saved' });
      } catch (e) {
        failed = true;
        if (e instanceof ApiError && e.status === 409 && e.current) {
          const current = setlistFromServer(e.current);
          version.current = current.version;
          pending.current = null;
          setSetlist(current);
          setSave({ kind: 'saved' });
          void tell(
            `${current.updatedBy ?? 'Outra pessoa'} alterou este repertório agora há pouco. A tela foi atualizada com a versão mais nova; refaça a sua última alteração.`,
            'Alterado por outra pessoa',
          );
        } else if (e instanceof ApiError && e.status === 404) {
          void tell('Este repertório foi excluído por outra pessoa.', 'Repertório excluído');
          navigate('/repertorios', { replace: true });
        } else {
          pending.current = pending.current ?? s;
          setSave({ kind: 'error', message: errorText(e) });
        }
      } finally {
        saving.current = null;
      }
    })();
    await saving.current;
    if (!failed && pending.current) return flush();
  };
  useEffect(() => () => void flush(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (fn: (s: Setlist) => Setlist) => {
    if (!canEditNow) return;
    setSetlist((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      pending.current = next;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, 600);
      return next;
    });
  };

  const updateItem = (itemId: string, patch: Partial<SetlistItem>) =>
    update((s) => ({ ...s, items: s.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) }));

  const addSong = (song: Song) => {
    update((s) => ({ ...s, items: [...s.items, { id: newId(), songId: song.id }] }));
    toast(`“${displayTitle(song.title)}” adicionada`);
  };

  if (!allowed) return <Navigate to={`/repertorios/${id}/tocar`} replace />;
  if (stored === null && !setlist) {
    return (
      <div className="empty-state">
        <p>Repertório não encontrado.</p>
        <button className="btn" onClick={() => navigate('/repertorios')}>
          Voltar
        </button>
      </div>
    );
  }
  if (!setlist) return null;

  const play = async () => {
    await flush();
    navigate(`/repertorios/${setlist.id}/tocar`);
  };

  const share = async () => {
    await flush();
    await shareAppLink(setlist.name, `/repertorios/${setlist.id}/tocar`);
  };

  const remove = async () => {
    const ok = await ask({
      title: 'Excluir repertório?',
      message: `“${setlist.name}” some para todos. As músicas continuam salvas.`,
      confirm: 'Excluir',
      cancel: 'Manter',
      danger: true,
    });
    if (!ok) return;
    window.clearTimeout(timer.current);
    pending.current = null;
    try {
      await removeSetlist(setlist.id);
      navigate('/repertorios', { replace: true });
      toast('Repertório excluído');
    } catch (e) {
      await tell(errorText(e), 'Não foi possível excluir');
    }
  };

  const stats = songStats((allSetlists ?? []).filter((s) => s.id !== setlist.id));

  return (
    <>
      <PageHeader title="Repertório" back={() => navigate('/repertorios')}>
        <SaveIndicator state={save} onRetry={flush} />
        <button className="icon-btn" onClick={share} aria-label="Compartilhar">
          <Icon name="share" />
        </button>
        <button className="btn primary sm" onClick={play} disabled={setlist.items.length === 0}>
          <Icon name="play" size={18} /> Tocar
        </button>
      </PageHeader>

      {!canEditNow && <p className="notice">Sem conexão: dá para ver, mas não alterar.</p>}
      <fieldset className="plain" disabled={!canEditNow}>
      {!editInfo ? (
        <button className="sl-info" onClick={() => setEditInfo(true)} aria-label="Editar nome, data e observações">
          <span className="grow">
            <span className="sl-info-name">{setlist.name || 'Sem nome'}</span>
            <span className="sl-info-date">
              {formatLongDate(setlist.date)} · {relativeDay(setlist.date)}
            </span>
            {setlist.notes && <span className="sl-info-notes">{setlist.notes}</span>}
          </span>
          <Icon name="edit" size={18} />
        </button>
      ) : (
      <div className="form sl-info-form">
        <div className="form-row">
          <label className="grow">
            Nome
            <input value={setlist.name} onChange={(e) => update((s) => ({ ...s, name: e.target.value }))} />
          </label>
          <label>
            Data
            <input type="date" value={setlist.date} onChange={(e) => update((s) => ({ ...s, date: e.target.value }))} />
          </label>
        </div>
        <label>
          Observações
          <textarea
            rows={2}
            value={setlist.notes ?? ''}
            placeholder="Opcional (ex.: ensaio sábado 16h)"
            onChange={(e) => update((s) => ({ ...s, notes: e.target.value || undefined }))}
          />
        </label>
        <button className="btn sm" onClick={() => setEditInfo(false)} style={{ alignSelf: 'flex-end' }}>
          <Icon name="check" size={18} /> Pronto
        </button>
      </div>
      )}

      <h3>Músicas ({setlist.items.length})</h3>
      <SortableList
        className="items"
        items={setlist.items}
        getId={(item) => item.id}
        onReorder={(items) => update((s) => ({ ...s, items }))}
        itemClassName={(item) => `item-card compact${openItem === item.id ? ' open' : ''}`}
        render={(item, index, handle) => {
          const song = songMap.get(item.songId);
          const open = openItem === item.id;
          return (
            <>
              <div className="item-top">
                {handle}
                <span className="num">{index + 1}</span>
                <button className="item-main" onClick={() => setOpenItem(open ? null : item.id)} aria-expanded={open}>
                  <span className="row-title">{song ? displayTitle(song.title) : 'Música não encontrada'}</span>
                  <span className="item-tags">
                    {song?.artist && <span className="muted">{song.artist}</span>}
                    {item.arrangement && <span className="tag">ordem própria</span>}
                    {item.notes && <span className="tag">obs.</span>}
                  </span>
                </button>
                {song?.key && (
                  <button
                    className={`pill key-pill${item.key && item.key !== song.key ? ' changed' : ''}`}
                    onClick={() => setOpenItem(open ? null : item.id)}
                    title={`Tom original: ${song.key}`}
                  >
                    {item.key || song.key}
                  </button>
                )}
                <button className="icon-btn sm" onClick={() => setOpenItem(open ? null : item.id)} aria-label={open ? 'Fechar' : 'Tom, ordem e observação'}>
                  <Icon name={open ? 'up' : 'down'} size={18} />
                </button>
              </div>
              {song && open && (
                <div className="item-expand">
                  {song.key && (
                    <div className="setting">
                      <span>
                        Tom neste repertório
                        <span className="muted small"> (original {song.key})</span>
                      </span>
                      <KeyPicker
                        originalKey={song.key}
                        value={item.key}
                        onChange={(k) => updateItem(item.id, { key: k === song.key ? undefined : k })}
                      />
                    </div>
                  )}
                  <div className="muted small">Ordem das partes</div>
                  <ArrangementEditor
                    sections={song.sections}
                    value={item.arrangement ?? song.arrangement}
                    onChange={(ids) =>
                      updateItem(item.id, { arrangement: sameOrder(ids, song.arrangement) ? undefined : ids })
                    }
                    defaultOrder={song.arrangement}
                    resetLabel="Voltar para a ordem padrão da música"
                  />
                  <label>
                    Observação para o grupo
                    <input
                      value={item.notes ?? ''}
                      placeholder="Ex.: começar só voz e violão"
                      onChange={(e) => updateItem(item.id, { notes: e.target.value || undefined })}
                    />
                  </label>
                  <button
                    className="btn sm danger"
                    onClick={() => {
                      update((s) => ({ ...s, items: s.items.filter((i) => i.id !== item.id) }));
                      setOpenItem(null);
                      toast(`“${displayTitle(song.title)}” saiu do repertório`);
                    }}
                  >
                    <Icon name="trash" size={16} /> Tirar do repertório
                  </button>
                </div>
              )}
            </>
          );
        }}
      />
      {setlist.items.length > 1 && <p className="muted small">Arraste pela alça para mudar a ordem das músicas.</p>}
      <button className="btn block" onClick={() => setPicking(true)}>
        <Icon name="plus" /> Adicionar músicas
      </button>

      <button className="btn danger" style={{ marginTop: 32 }} onClick={remove}>
        <Icon name="trash" size={18} /> Excluir repertório
      </button>
      </fieldset>
      {setlist.updatedBy && <p className="muted small">Última alteração: {setlist.updatedBy}</p>}

      {picking && (
        <SongPicker
          songs={songs ?? []}
          stats={stats}
          countIn={(sid) => setlist.items.filter((i) => i.songId === sid).length}
          onPick={addSong}
          onClose={() => setPicking(false)}
          onNew={async () => {
            await flush();
            navigate('/musicas/nova');
          }}
        />
      )}
    </>
  );
}

function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state.kind === 'saving') return <span className="muted small">Salvando…</span>;
  if (state.kind === 'error') {
    return (
      <button className="btn sm danger" onClick={onRetry} title={state.message}>
        Não salvou · tentar de novo
      </button>
    );
  }
  return null;
}

function SongPicker({
  songs,
  stats,
  countIn,
  onPick,
  onClose,
  onNew,
}: {
  songs: Song[];
  stats: Map<string, SongStats>;
  countIn: (id: string) => number;
  onPick: (s: Song) => void;
  onClose: () => void;
  onNew: () => void;
}) {
  const [q, setQ] = useState('');
  const list = searchSongs(songs, q);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog tall" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <h2>Adicionar músicas</h2>
          <button className="btn primary sm" onClick={onClose}>
            Concluir
          </button>
        </div>
        <input
          className="search"
          type="search"
          autoFocus
          placeholder="Nome, artista ou trecho da letra"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <ul className="list picker">
          {list.map(({ song: s, snippet }) => {
            const n = countIn(s.id);
            return (
              <li key={s.id}>
                <button className="list-row" onClick={() => onPick(s)}>
                  <div className="grow">
                    <div className="row-title">{displayTitle(s.title)}</div>
                    {s.artist && <div className="muted small">{s.artist}</div>}
                    {snippet ? <SearchSnippet snippet={snippet} /> : <div className="stats-line">{statsText(stats.get(s.id))}</div>}
                  </div>
                  {s.key && <span className="pill">{s.key}</span>}
                  {n > 0 && <span className="pill accent">✓{n > 1 ? ` ${n}×` : ''}</span>}
                  <Icon name="plus" size={18} />
                </button>
              </li>
            );
          })}
          {list.length === 0 && <li className="muted small">Nenhuma música encontrada.</li>}
        </ul>
        <button className="btn ghost sm" onClick={onNew}>
          <Icon name="plus" size={16} /> Cadastrar música nova
        </button>
      </div>
    </div>
  );
}
