import type { ReactNode } from "react";

export interface VisualOption {
  id: string;
  label: string;
  preview: ReactNode;
}

interface VisualPickerProps {
  label: string;
  value: string;
  options: VisualOption[];
  onChange: (id: string) => void;
  onHover?: (id: string | null) => void;
}

export function VisualPicker({ label, value, options, onChange, onHover }: VisualPickerProps) {
  const move = (current: string, step: number) => {
    const index = options.findIndex((option) => option.id === current);
    const next = options[(index + step + options.length) % options.length];
    if (next) onChange(next.id);
  };
  return (
    <div className="visual-picker" role="radiogroup" aria-label={label} onKeyDown={(event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowDown") move(value, 1);
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") move(value, -1);
    }}>
      <span className="muted">{label}</span>
      <div className="visual-grid">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={option.id === value}
            className={option.id === value ? "visual-option is-on" : "visual-option"}
            onMouseEnter={() => onHover?.(option.id)}
            onMouseLeave={() => onHover?.(null)}
            onClick={() => onChange(option.id)}
          >
            <span className="visual-preview">{option.preview}</span>
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
