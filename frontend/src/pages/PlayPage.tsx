import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { canEdit, useSession } from '../lib/session';
import type { Song } from '../lib/types';
import { Stage, type StageEntry } from '../components/Stage';
import { Icon } from '../components/Icon';

/** Tom escolhido por cada um durante a música (ex.: capotraste), guardado só neste aparelho. */
const localKeys = new Map<string, string>();

export function PlayPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editor = canEdit(useSession()?.user.role);
  const [, refresh] = useState(0);
  const data = useLiveQuery(async () => {
    const setlist = await db.setlists.get(id!);
    if (!setlist) return null;
    const songs = await db.songs.bulkGet(setlist.items.map((i) => i.songId));
    return { setlist, songs };
  }, [id]);

  if (data === undefined) return null;
  if (data === null) {
    return (
      <div className="empty-state">
        <p>Repertório não encontrado.</p>
        <button className="btn" onClick={() => navigate('/repertorios')}>
          Voltar
        </button>
      </div>
    );
  }

  const { setlist, songs } = data;
  const entries: StageEntry[] = [];
  setlist.items.forEach((item, i) => {
    const song = songs[i] as Song | undefined;
    if (song) {
      entries.push({
        id: item.id,
        song,
        toKey: localKeys.get(item.id) ?? item.key,
        arrangement: item.arrangement,
        notes: item.notes,
      });
    }
  });

  // Mudar o tom aqui vale só para este aparelho; o tom do repertório (para todos) se muda na edição.
  const onKeyChange = (index: number, key: string) => {
    const itemId = entries[index].id;
    const shared = setlist.items.find((it) => it.id === itemId)?.key ?? entries[index].song.key;
    if (key === shared) localKeys.delete(itemId);
    else localKeys.set(itemId, key);
    refresh((n) => n + 1);
  };

  const back = editor ? `/repertorios/${setlist.id}` : '/repertorios';
  return (
    <Stage
      title={setlist.name}
      entries={entries}
      onBack={() => navigate(back)}
      onKeyChange={onKeyChange}
      actions={
        editor && (
          <button className="icon-btn" onClick={() => navigate(`/repertorios/${setlist.id}`)} aria-label="Editar repertório">
            <Icon name="edit" />
          </button>
        )
      }
    />
  );
}
