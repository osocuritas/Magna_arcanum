import { createContext, useContext, useEffect } from "react";

export const DomainTintContext = createContext<(color: string | null) => void>(() => {});

export function useDomainTint(color: string | null) {
  const setTint = useContext(DomainTintContext);
  useEffect(() => {
    setTint(color);
    return () => setTint(null);
  }, [color, setTint]);
}
