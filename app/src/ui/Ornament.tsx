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

function RuneMark({ angle, kind }: { angle: number; kind: number }) {
  const shape = kind % 4;
  return (
    <g transform={`rotate(${angle} 50 50)`}>
      {shape === 0 && <path d="M50 3.2 51.55 6.7 50 10.2 48.45 6.7 Z" fill="currentColor" />}
      {shape === 1 && <path d="M50 3.6 V9.5 M47.3 6.55 H52.7" stroke="currentColor" strokeWidth="0.45" fill="none" />}
      {shape === 2 && <path d="M47.5 8.9 50 4.4 52.5 8.9" stroke="currentColor" strokeWidth="0.45" fill="none" />}
      {shape === 3 && (
        <>
          <circle cx="50" cy="6.5" r="1.9" fill="none" stroke="currentColor" strokeWidth="0.4" />
          <circle cx="50" cy="6.5" r="0.42" fill="currentColor" />
        </>
      )}
    </g>
  );
}

export function RuneRings() {
  const outer = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  const inner = [22, 67, 112, 157, 202, 247, 292, 337];
  return (
    <div className="rune-rings" aria-hidden="true">
      <svg className="rune-ring rune-ring-outer" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46.5" fill="none" stroke="currentColor" strokeWidth="0.35" />
        <circle cx="50" cy="50" r="43.6" fill="none" stroke="currentColor" strokeWidth="0.22" strokeDasharray="0.7 2.1" />
        {outer.map((angle, index) => <RuneMark key={angle} angle={angle} kind={index % 2 === 0 ? 0 : 1} />)}
      </svg>
      <svg className="rune-ring rune-ring-inner" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="42.2" fill="none" stroke="currentColor" strokeWidth="0.2" strokeDasharray="2.4 1.8" />
        {inner.map((angle, index) => <RuneMark key={angle} angle={angle} kind={index % 2 === 0 ? 3 : 2} />)}
      </svg>
    </div>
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
