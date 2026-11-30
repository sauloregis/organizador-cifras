import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { exportAll, requestPersistentStorage } from '../lib/db';
import { discardLegacy, useLegacy } from '../lib/legacy';
import { readPayloadFile, shareFile, payloadFile } from '../lib/share';
import { FONT_MAX, FONT_MIN, setPrefs, usePrefs } from '../lib/prefs';
import { canEdit, isAdmin, useSession } from '../lib/session';
import { syncNow, useSyncState } from '../lib/sync';
import type { SharePayload } from '../lib/types';
import { timeAgo } from '../lib/util';
import { PageHeader } from '../components/Layout';
import { Icon } from '../components/Icon';
import { logout } from './AuthPages';
import type { ImportPageState } from './ImportPage';

export function SettingsPage() {
  const prefs = usePrefs();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const user = useSession()!.user;
  const editor = canEdit(user.role);
  const sync = useSyncState();
  const legacy = useLegacy();

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null));
  }, []);

  const saveFile = async (payload: SharePayload, name: string) => {
    const date = new Date().toISOString().slice(0, 10);
    await shareFile('Backup Cifras Louvor', payloadFile(payload, `${name}-${date}`));
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const state: ImportPageState = { payload: await readPayloadFile(file) };
      navigate('/importar', { state });
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const discardOld = async () => {
    if (!legacy) return;
    const msg = editor
      ? 'Apagar deste aparelho as músicas da versão antiga? Envie para o servidor ou salve um arquivo antes, se quiser guardá-las.'
      : 'Apagar deste aparelho as músicas da versão antiga? Se quiser guardá-las, salve um arquivo antes e mande para um editor do grupo.';
    if (confirm(msg)) await discardLegacy();
  };

  const signOut = async () => {
    if (confirm('Sair da sua conta neste aparelho? As músicas baixadas serão apagadas daqui (ficam no servidor).')) {
      await logout();
    }
  };

  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="form">
        <h3>Sua conta</h3>
        <div className="item-card">
          <div className="row-title">{user.name}</div>
          <div className="muted small">
            {user.email} · {user.role}
          </div>
        </div>
        <div className="inline wrap">
          <button className="btn sm" onClick={() => navigate('/ajustes/senha')}>
            Trocar senha
          </button>
          {isAdmin(user.role) && (
            <button className="btn sm" onClick={() => navigate('/pessoas')}>
              <Icon name="mic" size={16} /> Pessoas e permissões
            </button>
          )}
          <button className="btn sm danger" onClick={signOut}>
            Sair
          </button>
        </div>

        <h3>Sincronização</h3>
        <div className="setting">
          <span className="muted small">
            {sync.status === 'syncing'
              ? 'Atualizando…'
              : sync.lastOk
                ? `Músicas atualizadas ${timeAgo(sync.lastOk)}. O app funciona sem internet com a última versão baixada.`
                : 'Ainda não baixou as músicas.'}
          </span>
          <button className="btn sm" onClick={() => syncNow()} disabled={sync.status === 'syncing'}>
            <Icon name="reset" size={16} /> Atualizar
          </button>
        </div>

        {legacy && (
          <>
            <h3>Músicas da versão antiga</h3>
            <p className="notice">
              Este aparelho tem {legacy.songs.length} música(s) e {legacy.setlists.length} repertório(s) da versão antiga do
              app, que ficavam só aqui.{' '}
              {editor ? 'Envie para o servidor para todos verem.' : 'Só editores podem enviar para o servidor.'}
            </p>
            {editor && (
              <button
                className="btn primary block"
                onClick={() => navigate('/importar', { state: { payload: legacy, legacy: true } satisfies ImportPageState })}
              >
                <Icon name="check" /> Revisar e enviar para o servidor
              </button>
            )}
            <button className="btn block" onClick={() => saveFile(legacy, 'cifras-versao-antiga')}>
              <Icon name="file" /> Salvar em arquivo
            </button>
            <button className="btn block danger" onClick={discardOld}>
              <Icon name="trash" /> Apagar deste aparelho
            </button>
          </>
        )}

        <h3>Exibição (só neste aparelho)</h3>
        <div className="setting">
          <span>Tamanho da letra</span>
          <div className="inline">
            <button className="icon-btn sm" onClick={() => setPrefs({ fontSize: Math.max(FONT_MIN, prefs.fontSize - 2) })}>
              <Icon name="minus" size={18} />
            </button>
            <span className="pill">{prefs.fontSize}px</span>
            <button className="icon-btn sm" onClick={() => setPrefs({ fontSize: Math.min(FONT_MAX, prefs.fontSize + 2) })}>
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={prefs.showChords} onChange={(e) => setPrefs({ showChords: e.target.checked })} />
          Mostrar cifras (desmarque para ver só a letra — modo vocal)
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={prefs.showSectionLabels}
            onChange={(e) => setPrefs({ showSectionLabels: e.target.checked })}
          />
          Mostrar nome das partes (Refrão, Ponte…)
        </label>
        <div className="setting">
          <span>Tema</span>
          <div className="tabs">
            <button className={prefs.theme === 'dark' ? 'on' : ''} onClick={() => setPrefs({ theme: 'dark' })}>
              Escuro
            </button>
            <button className={prefs.theme === 'light' ? 'on' : ''} onClick={() => setPrefs({ theme: 'light' })}>
              Claro
            </button>
          </div>
        </div>

        <h3>Backup</h3>
        <p className="muted small">
          As músicas ficam guardadas no servidor. Se quiser, salve também uma cópia em arquivo.
        </p>
        <button className="btn block" onClick={async () => saveFile(await exportAll(), 'cifras-backup')}>
          <Icon name="file" /> Exportar tudo (arquivo)
        </button>
        {editor && (
          <button className="btn block" onClick={() => fileInput.current?.click()}>
            <Icon name="down" /> Enviar arquivo de backup para o servidor
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <h3>Armazenamento</h3>
        {persisted ? (
          <p className="muted small">✓ O navegador garantiu que não vai apagar seus dados.</p>
        ) : (
          <>
            <p className="muted small">
              Alguns navegadores podem apagar dados de sites pouco usados. Instalar o app na tela inicial evita isso.
            </p>
            <button className="btn sm" onClick={() => requestPersistentStorage().then(setPersisted)}>
              Pedir armazenamento permanente
            </button>
          </>
        )}

        <h3>Instalar no celular</h3>
        <ul className="help-list muted small">
          <li>
            <b>Android (Chrome):</b> menu ⋮ → <i>Instalar app</i> / <i>Adicionar à tela inicial</i>.
          </li>
          <li>
            <b>iPhone (Safari):</b> botão compartilhar → <i>Adicionar à Tela de Início</i>.
          </li>
          <li>Depois de entrar uma vez, o app funciona sem internet (com a última versão baixada).</li>
        </ul>
        <p className="muted small">Cifras Louvor v{__APP_VERSION__}</p>
      </div>
    </>
  );
}
