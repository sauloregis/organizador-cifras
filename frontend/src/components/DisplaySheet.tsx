import { FONT_MAX, FONT_MIN, setPrefs, usePrefs } from '../lib/prefs';
import { Sheet } from './Dialogs';
import { Icon } from './Icon';

/** Painel "Aa": tamanho da letra e o que aparece na cifra (vale só neste aparelho). */
export function DisplaySheet({ onClose }: { onClose: () => void }) {
  const prefs = usePrefs();
  const setFont = (d: number) =>
    setPrefs((p) => ({ fontSize: Math.min(FONT_MAX, Math.max(FONT_MIN, p.fontSize + d)) }));

  return (
    <Sheet title="Exibição" onClose={onClose}>
      <div className="setting">
        <span>Tamanho da letra</span>
        <div className="inline">
          <button className="icon-btn" onClick={() => setFont(-2)} disabled={prefs.fontSize <= FONT_MIN} aria-label="Diminuir letra">
            <Icon name="minus" />
          </button>
          <span className="pill">{prefs.fontSize}px</span>
          <button className="icon-btn" onClick={() => setFont(2)} disabled={prefs.fontSize >= FONT_MAX} aria-label="Aumentar letra">
            <Icon name="plus" />
          </button>
        </div>
      </div>
      <div className="sheet-options">
        <Toggle
          checked={prefs.showChords}
          onChange={(v) => setPrefs({ showChords: v })}
          label="Mostrar cifras"
          hint="Desligado: só a letra, para quem canta"
        />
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
    </Sheet>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="toggle">
      <span className="grow">
        <span className="toggle-label">{label}</span>
        {hint && <span className="toggle-hint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden />
    </label>
  );
}
