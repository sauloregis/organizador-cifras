import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { createSetlist, errorText } from '../lib/repo';
import { useSyncState } from '../lib/sync';
import { formatDate, nextSunday } from '../lib/util';
import { PageHeader, useCanEditNow } from '../components/Layout';
import { Icon } from '../components/Icon';

export function SetlistsPage() {
  const navigate = useNavigate();
  const { allowed, canEditNow } = useCanEditNow();
  const sync = useSyncState();
  const [busy, setBusy] = useState(false);
  const setlists = useLiveQuery(() => db.setlists.orderBy('date').reverse().toArray(), []);

  const create = async () => {
    setBusy(true);
    try {
      const sl = await createSetlist({ name: 'Culto de domingo', date: nextSunday() });
      navigate(`/repertorios/${sl.id}`);
    } catch (e) {
      alert(errorText(e));
    } finally {
      setBusy(false);
    }
  };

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
      <ul className="list">
        {setlists?.map((sl) => (
          <li key={sl.id}>
            <div className="list-row">
              <Link to={allowed ? `/repertorios/${sl.id}` : `/repertorios/${sl.id}/tocar`} className="grow">
                <div className="row-title">{sl.name}</div>
                <div className="muted small">
                  {formatDate(sl.date)} · {sl.items.length} música{sl.items.length === 1 ? '' : 's'}
                </div>
              </Link>
              <button
                className="icon-btn accent"
                onClick={() => navigate(`/repertorios/${sl.id}/tocar`)}
                aria-label="Tocar"
                disabled={sl.items.length === 0}
              >
                <Icon name="play" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
