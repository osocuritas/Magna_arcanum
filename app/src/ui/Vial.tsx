interface VialProps {
  ratio: number;
}

export function Vial({ ratio }: VialProps) {
  const shown = Math.max(0, Math.min(1, ratio));
  const tone = ratio >= 0.95 ? "danger" : ratio >= 0.85 ? "amber" : "brass";
  const percent = Math.round(shown * 100);
  const label = ratio > 1 ? "El texto se sale de la carta" : `El texto ocupa el ${percent}%`;
  return (
    <span className={`vial is-${tone}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} title={label}>
      <i style={{ height: `${shown * 100}%` }} />
    </span>
  );
}
