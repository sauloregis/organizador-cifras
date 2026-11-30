import { Link, NavLink, Outlet } from 'react-router-dom';
import { useLegacy } from '../lib/legacy';
import { canEdit, useSession } from '../lib/session';
import { syncNow, useOnline, useSyncState } from '../lib/sync';
import { timeAgo } from '../lib/util';
import { Icon } from './Icon';

export function Layout() {
  return (
    <div className="layout">
      <div className="page">
        <StatusBar />
        <Outlet />
      </div>
      <nav className="bottom-nav">
        <NavLink to="/repertorios">
          <Icon name="list" />
          <span>Repertórios</span>
        </NavLink>
        <NavLink to="/musicas">
          <Icon name="music" />
          <span>Músicas</span>
        </NavLink>
        <NavLink to="/ajustes">
          <Icon name="settings" />
          <span>Ajustes</span>
        </NavLink>
      </nav>
    </div>
  );
}

/** Avisos de conexão/sincronização e de dados antigos guardados só neste aparelho. */
function StatusBar() {
  const online = useOnline();
  const sync = useSyncState();
  const legacy = useLegacy();
  const editor = canEdit(useSession()?.user.role);

  if (!online || sync.status === 'offline') {
    return (
      <p className="status-bar">
        <Icon name="eye" size={16} /> Sem conexão — mostrando a versão baixada
        {sync.lastOk ? ` ${timeAgo(sync.lastOk)}` : ''}.{editor ? ' Para editar, conecte-se à internet.' : ''}
      </p>
    );
  }
  if (sync.status === 'error') {
    return (
      <p className="status-bar error">
        Não consegui atualizar: {sync.error}{' '}
        <button className="btn sm" onClick={() => syncNow()}>
          Tentar de novo
        </button>
      </p>
    );
  }
  if (legacy) {
    return (
      <Link to="/ajustes" className="status-bar">
        <Icon name="file" size={16} /> Este aparelho tem {legacy.songs.length} música(s) da versão antiga, que só estavam
        aqui. Toque para ver.
      </Link>
    );
  }
  return null;
}

export function PageHeader({ title, back, children }: { title: string; back?: () => void; children?: React.ReactNode }) {
  return (
    <header className="page-head">
      {back && (
        <button className="icon-btn" onClick={back} aria-label="Voltar">
          <Icon name="back" />
        </button>
      )}
      <h1>{title}</h1>
      <div className="page-head-actions">{children}</div>
    </header>
  );
}

/** Pode editar agora? (perfil com permissão e com internet) */
export function useCanEditNow() {
  const role = useSession()?.user.role;
  const online = useOnline();
  const sync = useSyncState();
  const allowed = canEdit(role);
  return { allowed, online: online && sync.status !== 'offline', canEditNow: allowed && online && sync.status !== 'offline' };
}
