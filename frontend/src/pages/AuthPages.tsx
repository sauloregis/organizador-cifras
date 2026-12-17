import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { clearLocalData } from '../lib/db';
import { errorText } from '../lib/repo';
import { clearSession, getSession, setSession } from '../lib/session';
import type { User } from '../lib/types';
import { PageHeader } from '../components/Layout';
import { Icon } from '../components/Icon';
import { toast } from '../components/Dialogs';

interface LoginResponse {
  token: string;
  user: User;
}

/** Mostra um aviso se o servidor demorar (o plano grátis "dorme" quando ninguém usa). */
function useSlowHint(busy: boolean) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return setSlow(false);
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, [busy]);
  return slow;
}

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const slow = useSlowHint(busy);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api<LoginResponse>('/api/auth/login', { method: 'POST', body: { email: email.trim(), password } });
      setSession(r.token, r.user);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <form className="auth-card form" onSubmit={submit}>
        <div className="auth-brand">
          <Icon name="guitar" size={32} />
          <h1>Cifras Louvor</h1>
        </div>
        <label>
          E-mail
          <input
            type="email"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Senha
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p className="notice error">{error}</p>}
        {slow && <p className="notice">Acordando o servidor… na primeira vez do dia pode levar até 1 minuto.</p>}
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="muted small center">Não tem acesso? Peça ao administrador do grupo.</p>
      </form>
    </div>
  );
}

export function ChangePasswordPage({ forced = false }: { forced?: boolean }) {
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const slow = useSlowHint(busy);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 6) return setError('A nova senha precisa ter pelo menos 6 caracteres.');
    if (next !== confirm) return setError('A confirmação não é igual à nova senha.');
    setBusy(true);
    setError('');
    try {
      const r = await api<LoginResponse>('/api/auth/senha', {
        method: 'POST',
        body: { currentPassword: current, newPassword: next },
      });
      setSession(r.token, r.user);
      if (!forced) {
        toast('Senha alterada. Os outros aparelhos vão pedir login de novo.');
        navigate('/ajustes', { replace: true });
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const form = (
    <form className="form" onSubmit={submit}>
      {forced && (
        <p className="muted">
          Olá, {getSession()?.user.name.split(' ')[0]}! Antes de começar, troque a senha provisória por uma só sua.
        </p>
      )}
      <input type="email" autoComplete="username" value={getSession()?.user.email ?? ''} readOnly hidden />
      <label>
        {forced ? 'Senha provisória' : 'Senha atual'}
        <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </label>
      <label>
        Nova senha
        <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
      </label>
      <label>
        Repita a nova senha
        <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      </label>
      {error && <p className="notice error">{error}</p>}
      {slow && <p className="notice">Acordando o servidor… pode levar até 1 minuto.</p>}
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Salvando…' : 'Salvar nova senha'}
      </button>
      {forced && (
        <button type="button" className="btn ghost block" onClick={() => logout()}>
          Sair
        </button>
      )}
    </form>
  );

  if (forced) {
    return (
      <div className="auth">
        <div className="auth-card">
          <div className="auth-brand">
            <Icon name="guitar" size={32} />
            <h1>Crie sua senha</h1>
          </div>
          {form}
        </div>
      </div>
    );
  }
  return (
    <>
      <PageHeader title="Trocar senha" back={() => navigate('/ajustes')} />
      {form}
    </>
  );
}

/** Sai da conta e apaga a cópia local deste aparelho. */
export async function logout() {
  clearSession();
  await clearLocalData();
}
