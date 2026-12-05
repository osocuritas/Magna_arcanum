import { useState, type ReactNode } from "react";

interface SectionProps {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
  aside?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  locked?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function storedOpen(id: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(`ga-section:${id}`);
    if (value === "1") return true;
    if (value === "0") return false;
  } catch {
    // Sin almacenamiento, se usa el valor por defecto.
  }
  return fallback;
}

export function Section({ id, title, hint, children, aside, defaultOpen = true, open, locked = false, onOpenChange }: SectionProps) {
  const [local, setLocal] = useState(() => storedOpen(id, defaultOpen));
  const shown = open ?? local;
  const toggle = () => {
    const next = !shown;
    onOpenChange?.(next);
    if (open === undefined) setLocal(next);
    try {
      localStorage.setItem(`ga-section:${id}`, next ? "1" : "0");
    } catch {
      // La sección sigue abriéndose aunque no se pueda recordar.
    }
  };
  return (
    <div className="section">
      <button type="button" className="section-toggle" aria-expanded={shown} onClick={toggle}>
        <i />
        <span>{title}</span>
        {aside && <span className="section-aside" onClick={(event) => event.stopPropagation()}>{aside}</span>}
      </button>
      {shown && (
        <div className="section-body" inert={locked ? true : undefined}>
          {hint && <p className="muted">{hint}</p>}
          {children}
        </div>
      )}
    </div>
  );
}
