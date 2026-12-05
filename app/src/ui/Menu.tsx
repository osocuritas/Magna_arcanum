import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { pushKeyBlocker } from "./shortcuts.ts";

export interface MenuItem {
  id: string;
  label: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  onSelect: () => void;
}

interface MenuProps {
  label: ReactNode;
  ariaLabel: string;
  items: MenuItem[];
  variant?: "secondary" | "ghost";
  align?: "start" | "end";
  drop?: "down" | "up";
}

export function Menu({ label, ariaLabel, items, variant = "secondary", align = "start", drop = "down" }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const enabled = items.map((item, index) => ({ item, index })).filter((entry) => !entry.item.disabled);

  useEffect(() => {
    if (!open) return;
    const release = pushKeyBlocker();
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        return;
      }
      if (enabled.length === 0) return;
      const current = enabled.findIndex((entry) => entry.index === active);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        const next = enabled[(current + step + enabled.length) % enabled.length];
        if (next) setActive(next.index);
      }
      if (event.key === "Home") setActive(enabled[0].index);
      if (event.key === "End") setActive(enabled[enabled.length - 1].index);
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const chosen = items[active];
        if (chosen && !chosen.disabled) {
          chosen.onSelect();
          setOpen(false);
        }
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      release();
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [active, enabled, items, open]);

  return (
    <div className="menu" ref={rootRef}>
      <button
        type="button"
        className={`btn btn-${variant}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => {
          setOpen((value) => !value);
          const first = enabled[0];
          if (first) setActive(first.index);
        }}
      >
        {label}
        {typeof label === "string" && " ▾"}
      </button>
      {open && (
        <ul className={`menu-pop align-${align} drop-${drop}`} id={menuId} role="menu">
          {items.map((item, index) => (
            <li key={item.id} role="none">
              <button
                type="button"
                role="menuitem"
                className={["menu-item", index === active ? "is-active" : "", item.danger ? "danger" : ""].filter(Boolean).join(" ")}
                disabled={item.disabled}
                onMouseEnter={() => setActive(index)}
                onClick={() => {
                  item.onSelect();
                  setOpen(false);
                }}
              >
                <span>{item.checked ? "✓ " : ""}{item.label}</span>
                {item.shortcut && <kbd>{item.shortcut}</kbd>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
