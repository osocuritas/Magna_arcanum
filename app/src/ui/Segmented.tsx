import type { ReactNode } from "react";

export interface SegmentOption {
  id: string;
  label: string;
  icon?: ReactNode;
  count?: number;
}

interface SegmentedProps {
  label: string;
  value: string;
  options: SegmentOption[];
  onChange: (id: string) => void;
}

export function Segmented({ label, value, options, onChange }: SegmentedProps) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={option.id === value}
          className={option.id === value ? "is-on" : ""}
          onClick={() => onChange(option.id)}
        >
          {option.icon}
          <span>{option.label}</span>
          {option.count !== undefined && <em>{option.count}</em>}
        </button>
      ))}
    </div>
  );
}
