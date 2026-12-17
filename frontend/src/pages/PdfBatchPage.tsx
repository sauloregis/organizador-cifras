import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { readPdf } from '../lib/pdfImport';
import { songFromImport } from '../lib/pdfBatch';
import { findSameSong, sameSong } from '../lib/songMatch';
import { createSong, errorText } from '../lib/repo';
import { syncNow } from '../lib/sync';
import type { Song } from '../lib/types';
import { PageHeader, useCanEditNow } from '../components/Layout';
import { SongBody } from '../components/SongBody';
import { Icon } from '../components/Icon';
import { tell } from '../components/Dialogs';

export interface PdfBatchState {
  files: File[];
}

type Status = 'lendo' | 'pronta' | 'vazia' | 'erro' | 'enviando' | 'enviada' | 'falhou';

interface Item {
  uid: string;
  fileName: string;
  status: Status;
  song?: Song;
  /** id que o servidor deu ao salvar */
  savedId?: string;
  error?: string;
  include: boolean;
  open: boolean;
}

let seq = 0;
const canSend = (it: Item) => it.song && (it.status === 'pronta' || it.status === 'falhou');

/** Lê vários PDFs, mostra o que vai virar música (avisando das repetidas) e envia tudo de uma vez. */
export function PdfBatchPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { canEditNow } = useCanEditNow();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [sending, setSending] = useState(false);
  const queue = useRef(Promise.resolve());
  const existing = useLiveQuery(() => db.songs.toArray(), []) ?? [];

  const patch = (uid: string, p: Partial<Item> | ((it: Item) => Partial<Item>)) =>
    setItems((list) => list.map((it) => (it.uid === uid ? { ...it, ...(typeof p === 'function' ? p(it) : p) } : it)));

  const addFiles = (files: File[]) => {
    const pdfs = files.filter((f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
    if (!pdfs.length) return;
    const fresh: Item[] = pdfs.map((f) => ({ uid: `p${++seq}`, fileName: f.name, status: 'lendo', include: false, open: false }));
    setItems((list) => [...list, ...fresh]);
    // um PDF por vez: o leitor usa bastante memória no celular
    queue.current = queue.current.then(async () => {
      await syncNow().catch(() => {}); // lista do servidor atualizada para achar as repetidas
      for (let i = 0; i < pdfs.length; i++) {
        const uid = fresh[i].uid;
        try {
          const r = await readPdf(pdfs[i]);
          if (!r.text.trim()) {
            patch(uid, { status: 'vazia' });
            continue;
          }
          const song = songFromImport(r.text, pdfs[i].name, r.title, r.artist);
          const saved = await db.songs.toArray();
          setItems((list) => {
            const before = list.slice(0, list.findIndex((x) => x.uid === uid));
            const repeated = findSameSong(saved, song) || before.some((x) => x.song && x.include && sameSong(x.song, song));
            return list.map((x) => (x.uid === uid ? { ...x, status: 'pronta', song, include: !repeated } : x));
          });
        } catch (e) {
          patch(uid, { status: 'erro', error: (e as Error).message });
        }
      }
    });
  };

  const started = useRef(false);
  useEffect(() => {
    const st = location.state as PdfBatchState | null;
    if (st?.files?.length && !started.current) {
      started.current = true;
      addFiles(st.files);
      navigate('.', { replace: true, state: null }); // não lê de novo ao recarregar
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Música já cadastrada (inclusive as que este envio acabou de criar) ou repetida mais acima na lista. */
  const duplicateOf = (it: Item, index: number): string | undefined => {
    if (!it.song || it.status === 'enviada') return undefined;
    const saved = findSameSong(existing, it.song);
    if (saved) return `Já existe no app: “${saved.title}”${saved.artist ? ` — ${saved.artist}` : ''}.`;
    if (items.slice(0, index).some((x) => x.song && sameSong(x.song, it.song!))) {
      return 'Repetida: outra música desta lista tem o mesmo nome.';
    }
    return undefined;
  };

  const editSong = (uid: string, field: 'title' | 'artist', value: string) =>
    patch(uid, (it) => ({ song: it.song && { ...it.song, [field]: field === 'artist' ? value || undefined : value } }));

  const toSend = items.filter((it) => it.include && canSend(it));
  const reading = items.some((it) => it.status === 'lendo');
  const sent = items.filter((it) => it.status === 'enviada').length;

  const send = async () => {
    const blank = toSend.find((it) => !it.song!.title.trim());
    if (blank) {
      await tell(`Dê um nome para a música do arquivo “${blank.fileName}”.`, 'Falta um nome');
      return;
    }
    setSending(true);
    for (const it of toSend) {
      patch(it.uid, { status: 'enviando', error: undefined });
      try {
        const saved = await createSong({ ...it.song!, title: it.song!.title.trim() });
        patch(it.uid, { status: 'enviada', savedId: saved.id, include: false, open: false });
      } catch (e) {
        patch(it.uid, { status: 'falhou', error: errorText(e) });
      }
    }
    setSending(false);
  };

  const statusText = (it: Item) => {
    switch (it.status) {
      case 'lendo':
        return 'Lendo…';
      case 'vazia':
        return 'Não encontrei texto neste PDF (foto ou digitalização?). Ele será ignorado.';
      case 'erro':
        return `Não consegui ler este PDF: ${it.error}`;
      case 'enviando':
        return 'Enviando…';
      case 'falhou':
        return `Não foi enviada: ${it.error}`;
      default:
        return '';
    }
  };

  return (
    <>
      <PageHeader title="Importar PDFs" back={() => navigate('/musicas')}>
        <button className="btn sm" onClick={() => input.current?.click()} disabled={sending}>
          <Icon name="pdf" size={18} /> {items.length ? 'Mais PDFs' : 'Escolher PDFs'}
        </button>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          onChange={(e) => {
            addFiles([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
      </PageHeader>

      {items.length === 0 ? (
        <div className="empty-state">
          <p>Escolha um ou mais PDFs de cifras.</p>
          <p className="muted small">Cada arquivo vira uma música. Você confere a lista antes de enviar.</p>
        </div>
      ) : (
        <p className="muted small">
          Confira a lista. Toque em <Icon name="eye" size={14} /> para ver a cifra ou corrigir o nome. Músicas que já
          existem ficam desmarcadas.
        </p>
      )}

      <ul className="items">
        {items.map((it, i) => {
          const dup = duplicateOf(it, i);
          const msg = statusText(it);
          return (
            <li key={it.uid} className="item-card batch-item">
              <div className="item-top">
                {it.status === 'enviada' ? (
                  <span className="batch-ok" title="Enviada">
                    <Icon name="check" size={20} />
                  </span>
                ) : (
                  <input
                    type="checkbox"
                    className="batch-check"
                    aria-label={`Enviar ${it.song?.title ?? it.fileName}`}
                    checked={it.include && !!canSend(it)}
                    disabled={!canSend(it) || sending}
                    onChange={(e) => patch(it.uid, { include: e.target.checked })}
                  />
                )}
                <div className="grow">
                  <div className="row-title">{it.song?.title || it.fileName}</div>
                  <div className="muted small">
                    {it.song ? [it.song.artist, `${it.song.sections.length} parte(s)`, it.fileName].filter(Boolean).join(' · ') : ''}
                  </div>
                </div>
                {it.song?.key && <span className="pill">{it.song.key}</span>}
                {it.song && it.status !== 'enviada' && (
                  <button className="icon-btn" aria-label="Ver e corrigir" onClick={() => patch(it.uid, { open: !it.open })}>
                    <Icon name={it.open ? 'up' : 'eye'} />
                  </button>
                )}
              </div>
              {dup && <p className="batch-warn small">{dup} {it.include ? 'Será enviada mesmo assim.' : 'Marque se quiser enviar mesmo assim.'}</p>}
              {msg && <p className={`small ${it.status === 'lendo' || it.status === 'enviando' ? 'muted' : 'batch-error'}`}>{msg}</p>}
              {it.open && it.song && (
                <div className="item-expand">
                  <div className="form-row">
                    <label className="grow">
                      Nome
                      <input value={it.song.title} onChange={(e) => editSong(it.uid, 'title', e.target.value)} />
                    </label>
                    <label>
                      Artista
                      <input value={it.song.artist ?? ''} onChange={(e) => editSong(it.uid, 'artist', e.target.value)} />
                    </label>
                  </div>
                  <div className="batch-preview">
                    <SongBody song={it.song} showChords showLabels />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {items.length > 0 && (
        <div className="batch-actions">
          {sent > 0 && !sending && (
            <p className="small">
              {sent} música(s) enviada(s). Para ajustar alguma, abra-a na lista de músicas e toque em editar.
            </p>
          )}
          {!canEditNow && <p className="notice small">Sem conexão com o servidor: dá para conferir, mas enviar só com internet.</p>}
          <div className="form-row">
            <button className="btn" onClick={() => navigate('/musicas')} disabled={sending}>
              {sent ? 'Ver músicas' : 'Cancelar'}
            </button>
            <button className="btn primary" onClick={send} disabled={!toSend.length || sending || reading || !canEditNow}>
              {sending ? 'Enviando…' : reading ? 'Lendo PDFs…' : `Enviar ${toSend.length} música(s)`}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
