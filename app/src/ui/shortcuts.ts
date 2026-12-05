import { useEffect } from "react";

let blockers = 0;

export function pushKeyBlocker(): () => void {
  blockers += 1;
  return () => {
    blockers = Math.max(0, blockers - 1);
  };
}

export function keysBlocked(): boolean {
  return blockers > 0;
}

interface ParsedCombo {
  key: string;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
}

function parseCombo(combo: string): ParsedCombo {
  const parts = combo.toLowerCase().split("+").map((part) => part.trim());
  const key = parts.at(-1) ?? "";
  return {
    key,
    ctrl: parts.includes("ctrl") || parts.includes("mod"),
    shift: parts.includes("shift"),
    alt: parts.includes("alt"),
  };
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

function matches(event: KeyboardEvent, combo: ParsedCombo): boolean {
  const key = event.key.toLowerCase();
  const expected = combo.key === "esc" ? "escape" : combo.key === "del" ? "delete" : combo.key;
  if (key !== expected) return false;
  if (combo.ctrl !== (event.ctrlKey || event.metaKey)) return false;
  if (combo.shift !== event.shiftKey) return false;
  if (combo.alt !== event.altKey) return false;
  return true;
}

export function useShortcut(combo: string, handler: () => void, options?: { allowInField?: boolean; enabled?: boolean }) {
  const allowInField = options?.allowInField ?? false;
  const enabled = options?.enabled ?? true;
  useEffect(() => {
    if (!enabled) return;
    const parsed = parseCombo(combo);
    const onKey = (event: KeyboardEvent) => {
      if (keysBlocked() || !matches(event, parsed)) return;
      if (!allowInField && isTyping(event.target)) return;
      event.preventDefault();
      handler();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [allowInField, combo, enabled, handler]);
}
