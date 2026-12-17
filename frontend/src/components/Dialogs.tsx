// Janelas do próprio app no lugar de alert()/confirm() do navegador, que no celular parecem de site
// antigo e só oferecem "OK"/"Cancelar". Uso: `if (await ask({...}))`, `await tell('...')`, `toast('Salvo')`.

import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { Icon } from './Icon';

export interface AskOptions {
  title: string;
  message?: ReactNode;
  /** Texto do botão principal (ex.: "Excluir", "Salvar mesmo assim"). */
  confirm: string;
  /** Texto do botão de desistir. */
  cancel?: string;
  danger?: boolean;
}

interface Pending extends AskOptions {
  id: number;
  alertOnly: boolean;
  resolve: (ok: boolean) => void;
}

interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'error';
}

let seq = 0;
let dialogs: Pending[] = [];
let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

/** Pergunta com dois botões; resolve `true` se a pessoa confirmar. */
export function ask(opts: AskOptions): Promise<boolean> {
  return new Promise((resolve) => {
    dialogs = [...dialogs, { ...opts, id: ++seq, alertOnly: false, resolve }];
    emit();
  });
}

/** Aviso com um botão só. */
export function tell(message: ReactNode, title = 'Atenção'): Promise<void> {
  return new Promise((resolve) => {
    dialogs = [...dialogs, { title, message, confirm: 'Entendi', id: ++seq, alertOnly: true, resolve: () => resolve() }];
    emit();
  });
}

/** Aviso rápido no rodapé, some sozinho. */
export function toast(text: string, kind: Toast['kind'] = 'ok') {
  const t = { id: ++seq, text, kind };
  toasts = [...toasts, t];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    emit();
  }, 2600);
}

function close(d: Pending, ok: boolean) {
  dialogs = dialogs.filter((x) => x.id !== d.id);
  emit();
  d.resolve(ok);
}

/** Fica montado uma vez na raiz do app. */
export function DialogHost() {
  const state = useSyncExternalStore(subscribe, () => dialogs);
  const shown = useSyncExternalStore(subscribe, () => toasts);
  const top = state[state.length - 1];

  useEffect(() => {
    if (!top) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(top, false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [top]);

  return (
    <>
      {top && (
        <div className="overlay" onClick={() => close(top, false)}>
          <div className="dialog alert-dialog" role="alertdialog" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="dlg-title">{top.title}</h2>
            {top.message && <div className="dialog-message">{top.message}</div>}
            <div className="dialog-actions">
              {!top.alertOnly && (
                <button className="btn" onClick={() => close(top, false)}>
                  {top.cancel ?? 'Cancelar'}
                </button>
              )}
              <button className={`btn ${top.danger ? 'danger-solid' : 'primary'}`} autoFocus onClick={() => close(top, true)}>
                {top.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
      {shown.length > 0 && (
        <div className="toasts" role="status" aria-live="polite">
          {shown.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              {t.kind === 'ok' && <Icon name="check" size={18} />}
              {t.text}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** Painel que sobe de baixo (no computador, janela no meio). */
export function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`dialog${tall ? ' tall' : ''}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden />
        <div className="dialog-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
