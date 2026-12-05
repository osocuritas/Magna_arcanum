import { useState } from "react";

export const SUGGESTED_COLORS = [
  { name: "Amatista", value: "#6b3fa0" },
  { name: "Rubí", value: "#9b2c2c" },
  { name: "Esmeralda", value: "#1f7a4d" },
  { name: "Zafiro", value: "#1d4e89" },
  { name: "Ámbar", value: "#c4842a" },
] as const;

export const CARD_METALS = [
  { name: "Oro claro", value: "#fdec8d" },
  { name: "Oro viejo", value: "#b08d3e" },
  { name: "Latón", value: "#c4a574" },
  { name: "Plata", value: "#d9dde2" },
  { name: "Cobre", value: "#c47a52" },
  { name: "Bronce", value: "#a97142" },
] as const;

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  palette?: ReadonlyArray<{ name: string; value: string }>;
  metal?: boolean;
}

function normalize(text: string): string | null {
  const raw = text.trim().replace(/^#/, "");
  return /^[0-9a-fA-F]{6}$/.test(raw) ? `#${raw.toLowerCase()}` : null;
}

export function ColorField({ label, value, onChange, palette = SUGGESTED_COLORS, metal = false }: ColorFieldProps) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const shown = focused ? draft : value;
  return (
    <div className="color-field">
      <span className="muted">{label}</span>
      <div className="color-line">
        <label className="swatch" style={{ background: normalize(shown) ?? value }}>
          <span className="visually-hidden">{label}</span>
          <input
            type="color"
            aria-label={label}
            value={normalize(value) ?? "#000000"}
            onChange={(event) => onChange(event.target.value)}
          />
        </label>
        <input
          type="text"
          aria-label={`Código de ${label}`}
          spellCheck={false}
          value={shown}
          onFocus={() => {
            setDraft(value);
            setFocused(true);
          }}
          onChange={(event) => {
            setDraft(event.target.value);
            const next = normalize(event.target.value);
            if (next) onChange(next);
          }}
          onBlur={() => {
            setFocused(false);
            const next = normalize(draft);
            if (next) onChange(next);
          }}
        />
      </div>
      <div className="palette" role="listbox" aria-label="Tonos sugeridos">
        {palette.map((tone) => (
          <button key={tone.value} type="button" aria-pressed={value.toLowerCase() === tone.value} onClick={() => onChange(tone.value)}>
            <i
              className="chip-swatch"
              style={{ background: metal ? `linear-gradient(135deg, #fff6df, ${tone.value} 46%, #3a2a16)` : tone.value }}
            />
            {tone.name}
          </button>
        ))}
      </div>
    </div>
  );
}
