// Compartilhar: link para abrir no app (todos têm login) e arquivo de backup.

import type { SharePayload } from './types';
import { toast } from '../components/Dialogs';

/** Link direto para uma tela do app (ex.: "/repertorios/abc/tocar"). */
export function appLink(route: string): string {
  return `${location.origin}${location.pathname}#${route}`;
}

export function validatePayload(obj: unknown): SharePayload {
  const p = obj as Partial<SharePayload>;
  if (!p || p.app !== 'cifras-louvor' || !Array.isArray(p.songs) || !Array.isArray(p.setlists)) {
    throw new Error('Este arquivo não é do Cifras Louvor.');
  }
  return p as SharePayload;
}

function slugify(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

export function payloadFile(payload: SharePayload, name: string): File {
  const blob = JSON.stringify(payload);
  return new File([blob], `${slugify(name) || 'cifras'}.json`, { type: 'application/json' });
}

export type ShareResult = 'shared' | 'copied' | 'downloaded' | 'cancelled' | 'manual';

/** Tenta o menu de compartilhar do celular; se não houver, copia o link. */
export async function shareUrl(title: string, url: string): Promise<ShareResult> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text: title, url });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'manual';
  }
}

/** Tenta compartilhar o arquivo (WhatsApp etc.); se não der, baixa o arquivo. */
export async function shareFile(title: string, file: File): Promise<ShareResult> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ title, files: [file] });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

export async function readPayloadFile(file: File): Promise<SharePayload> {
  return validatePayload(JSON.parse(await file.text()));
}

/** Compartilha o link de uma tela e avisa o resultado. */
export async function shareAppLink(title: string, route: string) {
  const url = appLink(route);
  const r = await shareUrl(title, url);
  if (r === 'copied') toast('Link copiado. Cole no grupo do WhatsApp.');
  if (r === 'manual') prompt('Copie o link:', url);
}
