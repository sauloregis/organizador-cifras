import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { createSetlist, errorText } from '../lib/repo';
import { useSyncState } from '../lib/sync';
import { displayTitle, daysUntil, formatDate, formatLongDate, nextSunday, relativeDay, todayISO } from '../lib/util';
import type { Setlist, Song } from '../lib/types';
import { PageHeader, useCanEditNow } from '../components/Layout';
import { tell } from '../components/Dialogs';
import { Icon } from '../components/Icon';

/** Quantas músicas o cartão do próximo culto mostra antes do "+N". */
const PREVIEW = 6;

export function SetlistsPage() {
  const navigate = useNavigate();
  const { allowed, canEditNow } = useCanEditNow();
  const sync = useSyncState();
  const [busy, setBusy] = useState(false);
  const setlists = useLiveQuery(() => db.setlists.toArray(), []);
  const songs = useLiveQuery(() => db.songs.toArray(), []);
  const songMap = new Map((songs ?? []).map((s) => [s.id, s]));

  const today = todayISO();
  const upcoming = (setlists ?? []).filter((s) => daysUntil(s.date, today) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  const past = (setlists ?? []).filter((s) => daysUntil(s.date, today) < 0).sort((a, b) => b.date.localeCompare(a.date));
  const [next, ...later] = upcoming;

  const create = async () => {
    setBusy(true);
    try {
      const sl = await createSetlist({ name: 'Culto de domingo', date: nextSunday() });
      navigate(`/repertorios/${sl.id}`);
    } catch (e) {
      await tell(errorText(e), 'Não foi possível criar');
    } finally {
      setBusy(false);
    }
  };

  const openPath = (sl: Setlist) => (allowed ? `/repertorios/${sl.id}` : `/repertorios/${sl.id}/tocar`);

  return (
    <>
      <PageHeader title="Repertórios">
        {allowed && (
          <button className="btn primary sm" onClick={create} disabled={!canEditNow || busy}>
            <Icon name="plus" size={18} /> {busy ? 'Criando…' : 'Novo'}
          </button>
        )}
      </PageHeader>
      {setlists && setlists.length === 0 && (
        <div className="empty-state">
          {sync.status === 'syncing' || sync.status === 'idle' ? (
            <p>Baixando os repertórios…</p>
          ) : (
            <>
              <p>Nenhum repertório ainda.</p>
              <p className="muted small">
                {allowed ? (
                  <>
                    Crie o repertório do domingo, adicione as músicas na ordem e toque em <b>Tocar</b> para ver tudo em
                    sequência.
                  </>
                ) : (
                  'Quando o repertório do domingo for montado, ele aparece aqui.'
                )}
              </p>
            </>
          )}
        </div>
      )}

      {next && <NextCard setlist={next} songMap={songMap} canEdit={allowed} />}

      {later.length > 0 && (
        <>
          <h3>Próximos</h3>
          <ul className="list">
            {later.map((sl) => (
              <SetlistRow key={sl.id} setlist={sl} to={openPath(sl)} />
            ))}
          </ul>
        </>
      )}

      {past.length > 0 && (
        <details className="past" open={!next}>
          <summary>
            <span>Anteriores</span>
            <span className="pill">{past.length}</span>
            <Icon name="chevronDown" size={18} />
          </summary>
          <ul className="list">
            {past.map((sl) => (
              <SetlistRow key={sl.id} setlist={sl} to={openPath(sl)} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

/** Cartão grande do próximo culto: data por extenso, músicas e o botão Tocar. */
function NextCard({ setlist, songMap, canEdit }: { setlist: Setlist; songMap: Map<string, Song>; canEdit: boolean }) {
  const navigate = useNavigate();
  const items = setlist.items.map((i) => ({ item: i, song: songMap.get(i.songId) })).filter((x) => x.song);
  const when = relativeDay(setlist.date);
  return (
    <section className="next-service">
      <div className="next-service-when">
        <Icon name="calendar" size={16} />
        <span>
          {formatLongDate(setlist.date)} · <b>{when}</b>
        </span>
      </div>
      <h2>{setlist.name}</h2>
      {setlist.notes && <p className="next-service-notes">{setlist.notes}</p>}
      {items.length > 0 ? (
        <ol className="next-service-songs">
          {items.slice(0, PREVIEW).map(({ item, song }) => (
            <li key={item.id}>
              <span className="grow">{displayTitle(song!.title)}</span>
              {song!.key && <span className="pill">{item.key || song!.key}</span>}
            </li>
          ))}
          {items.length > PREVIEW && <li className="muted">+ {items.length - PREVIEW} música(s)</li>}
        </ol>
      ) : (
        <p className="muted small">Ainda sem músicas.</p>
      )}
      <div className="next-service-actions">
        <button
          className="btn primary big"
          onClick={() => navigate(`/repertorios/${setlist.id}/tocar`)}
          disabled={items.length === 0}
        >
          <Icon name="play" size={20} /> Tocar
        </button>
        {canEdit && (
          <Link className="btn" to={`/repertorios/${setlist.id}`}>
            <Icon name="edit" size={18} /> Editar
          </Link>
        )}
      </div>
    </section>
  );
}

function SetlistRow({ setlist, to }: { setlist: Setlist; to: string }) {
  const navigate = useNavigate();
  return (
    <li>
      <div className="list-row">
        <Link to={to} className="grow">
          <div className="row-title">{setlist.name}</div>
          <div className="muted small">
            {formatDate(setlist.date)} · {relativeDay(setlist.date)} · {setlist.items.length} música
            {setlist.items.length === 1 ? '' : 's'}
          </div>
        </Link>
        <button
          className="play-btn"
          onClick={() => navigate(`/repertorios/${setlist.id}/tocar`)}
          aria-label={`Tocar ${setlist.name}`}
          disabled={setlist.items.length === 0}
        >
          <Icon name="play" size={18} />
        </button>
      </div>
    </li>
  );
}
