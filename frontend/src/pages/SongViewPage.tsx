import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { canEdit, useSession } from '../lib/session';
import { shareAppLink } from '../lib/share';
import { Stage } from '../components/Stage';
import { Icon } from '../components/Icon';
import { displayTitle } from '../lib/util';

export function SongViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editor = canEdit(useSession()?.user.role);
  const song = useLiveQuery(() => db.songs.get(id!).then((s) => s ?? null), [id]);
  const [toKey, setToKey] = useState<string>();

  if (song === undefined) return null;
  if (song === null) {
    return (
      <div className="empty-state">
        <p>Música não encontrada.</p>
        <button className="btn" onClick={() => navigate('/musicas')}>
          Voltar
        </button>
      </div>
    );
  }

  return (
    <Stage
      title={displayTitle(song.title)}
      entries={[{ id: song.id, song, toKey }]}
      onBack={() => navigate('/musicas')}
      onKeyChange={(_, k) => setToKey(k)}
      actions={
        <>
          <button className="icon-btn" onClick={() => shareAppLink(song.title, `/musicas/${song.id}`)} aria-label="Compartilhar">
            <Icon name="share" />
          </button>
          {editor && (
            <button className="icon-btn" onClick={() => navigate(`/musicas/${song.id}/editar`)} aria-label="Editar">
              <Icon name="edit" />
            </button>
          )}
        </>
      }
    />
  );
}
