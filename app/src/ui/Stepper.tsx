import type { ReactNode } from "react";

interface StepperProps {
  label: string;
  value: number | null;
  min: number;
  max: number;
  onChange: (value: number | null) => void;
  icon?: ReactNode;
  allowEmpty?: boolean;
}

export function Stepper({ label, value, min, max, onChange, icon, allowEmpty = false }: StepperProps) {
  const shown = value ?? null;
  const down = () => {
    if (shown === null) return;
    if (shown <= min) onChange(allowEmpty ? null : min);
    else onChange(shown - 1);
  };
  const up = () => onChange(shown === null ? min : Math.min(max, shown + 1));
  return (
    <div className="stepper">
      <span>{label}</span>
      <div className="stepper-row">
        {icon}
        <button type="button" className="icon-button btn btn-secondary" aria-label={`Bajar ${label}`} onClick={down}>−</button>
        <output>{shown === null ? "—" : shown}</output>
        <button type="button" className="icon-button btn btn-secondary" aria-label={`Subir ${label}`} onClick={up}>+</button>
      </div>
    </div>
  );
}
