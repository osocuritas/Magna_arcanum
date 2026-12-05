import { useState } from "react";

export function useStoredNumber(key: string, fallback: number, min: number, max: number) {
  const [value, setValue] = useState(() => {
    try {
      const raw = Number(localStorage.getItem(key));
      if (Number.isFinite(raw)) return Math.min(max, Math.max(min, raw));
    } catch {
      // Se usa el tamaño por defecto.
    }
    return fallback;
  });
  const update = (next: number) => {
    const clamped = Math.min(max, Math.max(min, Math.round(next)));
    setValue(clamped);
    try {
      localStorage.setItem(key, String(clamped));
    } catch {
      // El tamaño se mantiene en esta sesión.
    }
  };
  return [value, update] as const;
}
