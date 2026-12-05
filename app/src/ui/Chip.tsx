import type { ReactNode } from "react";

interface ChipProps {
  pressed: boolean;
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  color?: string;
}

export function Chip({ pressed, label, onClick, icon, color }: ChipProps) {
  return (
    <button type="button" className={pressed ? "chip is-on" : "chip"} aria-pressed={pressed} onClick={onClick}>
      {color && <i className="chip-swatch" style={{ background: color }} />}
      {icon}
      {label}
    </button>
  );
}
