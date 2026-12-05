interface PipsProps {
  label: string;
  value: number | null;
  max?: number;
  onChange: (value: number | null) => void;
}

export function Pips({ label, value, max = 10, onChange }: PipsProps) {
  const outside = value !== null && (value < 1 || value > max);
  const move = (step: number) => {
    const current = value !== null && value >= 1 && value <= max ? value : 0;
    const next = current + step;
    onChange(next < 1 ? null : Math.min(max, next));
  };
  return (
    <div className="pips">
      <span>{label}</span>
      <div className="pip-row" role="radiogroup" aria-label={label}>
        {Array.from({ length: max }, (_, index) => index + 1).map((pip) => (
          <button
            key={pip}
            type="button"
            role="radio"
            aria-checked={value === pip}
            aria-label={`${label} ${pip}`}
            className={value === pip ? "is-on" : ""}
            onClick={() => onChange(value === pip ? null : pip)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowUp") {
                event.preventDefault();
                move(1);
              }
              if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
                event.preventDefault();
                move(-1);
              }
            }}
          />
        ))}
      </div>
      {outside && <p className="muted">Fuera de rango: {value}. La rueda de la carta lo acerca al 1–{max}.</p>}
    </div>
  );
}
