import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { errorText } from '../lib/repo';
import { getSession } from '../lib/session';
import { appLink } from '../lib/share';
import type { Role, User } from '../lib/types';
import { PageHeader } from '../components/Layout';
import { Icon } from '../components/Icon';
import { ask, toast } from '../components/Dialogs';

const ROLES: { value: Role; label: string; help: string }[] = [
  { value: 'Leitor', label: 'Leitor', help: 'Vê músicas e repertórios.' },
  { value: 'Editor', label: 'Editor', help: 'Também cadastra e edita músicas e repertórios.' },
  { value: 'Administrador', label: 'Administrador', help: 'Também cadastra pessoas e muda os perfis.' },
];

/** Senha provisória fácil de ditar/digitar no celular. */
function tempPassword() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 10000;
  return `louvor${String(n).padStart(4, '0')}`;
}

interface Credentials {
  name: string;
  email: string;
  password: string;
}

export function UsersPage() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [created, setCreated] = useState<Credentials | null>(null);
  const me = getSession()?.user.id;

  const load = () =>
    api<User[]>('/api/usuarios').then(
      (u) => {
        setUsers(u);
        setError('');
      },
      (e) => setError(errorText(e)),
    );
  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <PageHeader title="Pessoas" back={() => navigate('/ajustes')}>
        <button className="btn primary sm" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} /> Adicionar
        </button>
      </PageHeader>
      {error && (
        <p className="notice error">
          {error}{' '}
          <button className="btn sm" onClick={load}>
            Tentar de novo
          </button>
        </p>
      )}
      {!users && !error && <p className="muted">Carregando…</p>}
      <ul className="list">
        {users?.map((u) => (
          <li key={u.id}>
            <button className="list-row" onClick={() => setEditing(u)}>
              <div className="grow">
                <div className="row-title">
                  {u.name} {u.id === me && <span className="muted small">(você)</span>}
                </div>
                <div className="muted small">
                  {u.email}
                  {u.mustChangePassword && u.active && ' · ainda não entrou'}
                </div>
              </div>
              {!u.active ? <span className="pill">desativado</span> : <span className={`pill${u.role !== 'Leitor' ? ' accent' : ''}`}>{u.role}</span>}
            </button>
          </li>
        ))}
      </ul>
      <ul className="help-list muted small">
        {ROLES.map((r) => (
          <li key={r.value}>
            <b>{r.label}:</b> {r.help}
          </li>
        ))}
      </ul>

      {editing && (
        <UserDialog
          user={editing === 'new' ? null : editing}
          isMe={editing !== 'new' && editing.id === me}
          onClose={() => setEditing(null)}
          onSaved={(creds) => {
            setEditing(null);
            if (creds) setCreated(creds);
            load();
          }}
        />
      )}
      {created && <CredentialsDialog creds={created} onClose={() => setCreated(null)} />}
    </>
  );
}

function UserDialog({
  user,
  isMe,
  onClose,
  onSaved,
}: {
  user: User | null;
  isMe: boolean;
  onClose: () => void;
  onSaved: (creds?: Credentials) => void;
}) {
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState<Role>(user?.role ?? 'Leitor');
  const [active, setActive] = useState(user?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (user) {
        await api(`/api/usuarios/${user.id}`, { method: 'PUT', body: { name: name.trim(), role, active } });
        onSaved();
      } else {
        const password = tempPassword();
        await api('/api/usuarios', {
          method: 'POST',
          body: { name: name.trim(), email: email.trim(), role, temporaryPassword: password },
        });
        onSaved({ name: name.trim(), email: email.trim().toLowerCase(), password });
      }
    });
  };

  const resetPassword = async () => {
    if (
      !user ||
      !(await ask({
        title: 'Nova senha provisória?',
        message: `A senha atual de ${user.name} deixa de funcionar.`,
        confirm: 'Gerar senha nova',
        cancel: 'Cancelar',
      }))
    )
      return;
    run(async () => {
      const password = tempPassword();
      await api(`/api/usuarios/${user.id}/senha`, { method: 'POST', body: { temporaryPassword: password } });
      onSaved({ name: user.name, email: user.email, password });
    });
  };

  return (
    <div className="overlay" onClick={onClose}>
      <form className="dialog form" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="dialog-head">
          <h2>{user ? 'Editar pessoa' : 'Adicionar pessoa'}</h2>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Fechar">
            <Icon name="close" size={18} />
          </button>
        </div>
        <label>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus={!user} />
        </label>
        <label>
          E-mail
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={!!user}
            autoCapitalize="off"
            inputMode="email"
          />
        </label>
        <label>
          Perfil
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={isMe}>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label} — {r.help}
              </option>
            ))}
          </select>
        </label>
        {user && !isMe && (
          <label className="check">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Acesso ativo (desmarque para bloquear sem apagar)
          </label>
        )}
        {isMe && <p className="muted small">Você não pode mudar o seu próprio perfil.</p>}
        {error && <p className="notice error">{error}</p>}
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Salvando…' : user ? 'Salvar' : 'Adicionar e gerar senha provisória'}
        </button>
        {user && (
          <button type="button" className="btn block" onClick={resetPassword} disabled={busy}>
            <Icon name="reset" size={18} /> Gerar nova senha provisória
          </button>
        )}
      </form>
    </div>
  );
}

function CredentialsDialog({ creds, onClose }: { creds: Credentials; onClose: () => void }) {
  const text =
    `Olá, ${creds.name.split(' ')[0]}! Seu acesso ao Cifras Louvor:\n` +
    `${appLink('/')}\n` +
    `E-mail: ${creds.email}\n` +
    `Senha provisória: ${creds.password}\n` +
    `No primeiro acesso você vai criar a sua senha.`;

  const send = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('Mensagem copiada. Cole no WhatsApp da pessoa.');
    } catch {
      /* sem acesso à área de transferência: dá para selecionar o texto acima */
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <h2>Senha provisória</h2>
          <button className="icon-btn sm" onClick={onClose} aria-label="Fechar">
            <Icon name="close" size={18} />
          </button>
        </div>
        <p>Envie estes dados para {creds.name}. Esta senha só aparece agora.</p>
        <pre className="credentials">{text}</pre>
        <button className="btn primary block" onClick={send}>
          <Icon name="share" /> Enviar (WhatsApp…)
        </button>
        <button className="btn ghost block" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  );
}
