import logoUrl from "../assets/magna-arcanum.png";

export function Sigil({ size = 28 }: { size?: number }) {
  const marks = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <svg className="sigil" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="1.2 3.4" />
      {marks.map((angle) => (
        <rect key={angle} x="30.6" y="3.2" width="2.8" height="2.8" fill="currentColor" transform={`rotate(${angle} 32 32)`} />
      ))}
      <path d="M32 14 L36.2 27.8 L50 32 L36.2 36.2 L32 50 L27.8 36.2 L14 32 L27.8 27.8 Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="2.6" fill="var(--domain)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="wordmark">
      <img className="wordmark-logo" src={logoUrl} alt="" />
      <span>Magna Arcanum</span>
    </div>
  );
}
