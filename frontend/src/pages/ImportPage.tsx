import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { discardLegacy, uploadPayload } from '../lib/legacy';
import { errorText } from '../lib/repo';
import type { SharePayload } from '../lib/types';
import { displayTitle, byTitle, formatDate } from '../lib/util';
import { PageHeader, useCanEditNow } from '../components/Layout';
import { Icon } from '../components/Icon';
import { tell } from '../components/Dialogs';

export interface ImportPageState {
  payload: SharePayload;
  /** Veio da versão antiga do app (dados guardados só neste aparelho). */
  legacy?: boolean;
}

/** Envia para o servidor músicas e repertórios de um arquivo de backup ou da versão antiga do app. */
export function ImportPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { canEditNow } = useCanEditNow();
  const state = location.state as ImportPageState | null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!state?.payload) {
    return (
      <>
        <PageHeader title="Enviar para o servidor" back={() => navigate('/ajustes')} />
        <p className="notice">Nada para enviar. Escolha um arquivo em Ajustes.</p>
      </>
    );
  }
  const { payload, legacy } = state;

  const upload = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await uploadPayload(payload);
      if (legacy) await discardLegacy();
      const repetidas = payload.songs.length - r.songs;
      await tell(
        `${r.songs} música(s) e ${r.setlists} repertório(s) enviados.` +
          (repetidas > 0 ? ` ${repetidas} música(s) já existiam no servidor e não foram duplicadas.` : ''),
        'Pronto!',
      );
      navigate('/musicas', { replace: true });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Enviar para o servidor" back={() => navigate('/ajustes')} />
      <div className="form">
        <p className="muted small">
          {payload.songs.length} música(s) e {payload.setlists.length} repertório(s). Músicas com o mesmo nome e artista de
          uma que já está no servidor não são duplicadas.
        </p>
        {payload.setlists.map((sl) => (
          <div key={sl.id} className="item-card">
            <div className="row-title">{sl.name}</div>
            <div className="muted small">
              {formatDate(sl.date)} · {sl.items.length} músicas
            </div>
          </div>
        ))}
        <ul className="list">
          {[...payload.songs].sort(byTitle).map((song) => (
            <li key={song.id} className="list-row">
              <div className="grow">
                <div className="row-title">{displayTitle(song.title)}</div>
                {song.artist && <div className="muted small">{song.artist}</div>}
              </div>
              {song.key && <span className="pill">{song.key}</span>}
            </li>
          ))}
        </ul>
        {error && <p className="notice error">{error}</p>}
        {!canEditNow && <p className="notice">Sem conexão: conecte-se à internet para enviar.</p>}
        <button className="btn primary block" onClick={upload} disabled={busy || !canEditNow}>
          <Icon name="check" /> {busy ? 'Enviando…' : 'Enviar para todos'}
        </button>
      </div>
    </>
  );
}
