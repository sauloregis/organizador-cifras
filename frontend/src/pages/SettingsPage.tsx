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
import { ask, tell } from '../components/Dialogs';
import { Toggle } from '../components/DisplaySheet';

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
      await tell((e as Error).message, 'Arquivo inválido');
    }
  };

  const discardOld = async () => {
    if (!legacy) return;
    const msg = editor
      ? 'Apagar deste aparelho as músicas da versão antiga? Envie para o servidor ou salve um arquivo antes, se quiser guardá-las.'
      : 'Apagar deste aparelho as músicas da versão antiga? Se quiser guardá-las, salve um arquivo antes e mande para um editor do grupo.';
    if (await ask({ title: 'Apagar a versão antiga?', message: msg, confirm: 'Apagar', cancel: 'Manter', danger: true })) await discardLegacy();
  };

  const signOut = async () => {
    if (
      await ask({
        title: 'Sair da conta?',
        message: 'As músicas baixadas saem deste aparelho (continuam no servidor). Para entrar de novo, use seu e-mail e senha.',
        confirm: 'Sair',
        cancel: 'Ficar',
        danger: true,
      })
    ) {
      await logout();
    }
  };

  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="form">
        <h3>Sua conta</h3>
        <div className="settings-group">
          <div className="settings-account">
            <span className="avatar" aria-hidden>
              {user.name.trim().charAt(0).toUpperCase()}
            </span>
            <span className="grow">
              <span className="row-title">{user.name}</span>
              <span className="muted small">
                {user.email} · {user.role}
              </span>
            </span>
          </div>
          <button className="settings-link" onClick={() => navigate('/ajustes/senha')}>
            <Icon name="key" size={20} />
            <span className="grow">Trocar senha</span>
            <Icon name="next" size={18} />
          </button>
          {isAdmin(user.role) && (
            <button className="settings-link" onClick={() => navigate('/pessoas')}>
              <Icon name="users" size={20} />
              <span className="grow">Pessoas e permissões</span>
              <Icon name="next" size={18} />
            </button>
          )}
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
            <button className="icon-btn" aria-label="Diminuir letra" onClick={() => setPrefs({ fontSize: Math.max(FONT_MIN, prefs.fontSize - 2) })}>
              <Icon name="minus" size={18} />
            </button>
            <span className="pill">{prefs.fontSize}px</span>
            <button className="icon-btn" aria-label="Aumentar letra" onClick={() => setPrefs({ fontSize: Math.min(FONT_MAX, prefs.fontSize + 2) })}>
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>
        <div className="sheet-options">
          <Toggle checked={prefs.showChords} onChange={(v) => setPrefs({ showChords: v })} label="Mostrar cifras" hint="Desligado: só a letra, para quem canta" />
          <Toggle
            checked={prefs.showSectionLabels}
            onChange={(v) => setPrefs({ showSectionLabels: v })}
            label="Nome das partes"
            hint="Refrão, Ponte, Verso…"
          />
          <Toggle
            checked={prefs.collapseRepeats}
            onChange={(v) => setPrefs({ collapseRepeats: v })}
            label="Resumir repetições"
            hint="“Refrão ×2” e parte repetida só com o nome"
          />
        </div>
        <div className="setting">
          <span>Tema</span>
          <div className="tabs">
            <button className={prefs.theme === 'auto' ? 'on' : ''} onClick={() => setPrefs({ theme: 'auto' })}>
              Automático
            </button>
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
        <button className="btn block danger signout" onClick={signOut}>
          <Icon name="logout" size={18} /> Sair da conta
        </button>
        <p className="muted small center">Cifras Louvor v{__APP_VERSION__}</p>
      </div>
    </>
  );
}
