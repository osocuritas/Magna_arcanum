export function Divider() {
  return (
    <div className="divider" role="separator">
      <span />
      <i />
      <span />
    </div>
  );
}

export function Filigree() {
  return (
    <>
      <Corner className="nw" />
      <Corner className="ne" />
      <Corner className="sw" />
      <Corner className="se" />
    </>
  );
}

function Corner({ className }: { className: string }) {
  return (
    <svg className={`filigree ${className}`} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M6 30C6 10 10 6 30 6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M6 18C6 10 10 6 18 6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="9" cy="9" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function RuneCircle() {
  return (
    <svg className="rune-circle" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="0.35" />
      <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="0.25" strokeDasharray="0.8 2.2" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="currentColor" strokeWidth="0.3" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <rect key={angle} x="49.2" y="4" width="1.6" height="1.6" fill="currentColor" transform={`rotate(${angle} 50 50)`} />
      ))}
    </svg>
  );
}
