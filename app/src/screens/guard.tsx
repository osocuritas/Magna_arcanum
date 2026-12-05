import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";

export interface LeaveGuard {
  dirty: boolean;
  save: () => Promise<boolean>;
  flush?: () => Promise<void>;
}

interface GuardApi {
  register: (guard: LeaveGuard | null) => void;
  requestLeave: (go: () => void) => void;
}

const GuardContext = createContext<GuardApi | null>(null);

export function GuardProvider({ api, children }: { api: GuardApi; children: ReactNode }) {
  return <GuardContext.Provider value={api}>{children}</GuardContext.Provider>;
}

export function useLeaveGuard(dirty: boolean, save: () => Promise<boolean>, flush?: () => Promise<void>) {
  const ctx = useContext(GuardContext);
  const saveRef = useRef(save);
  const flushRef = useRef(flush);
  saveRef.current = save;
  flushRef.current = flush;
  useEffect(() => {
    ctx?.register({
      dirty,
      save: () => saveRef.current(),
      flush: flushRef.current ? () => flushRef.current!() : undefined,
    });
    return () => ctx?.register(null);
  }, [ctx, dirty]);
}

export function useRequestLeave(): (go: () => void) => void {
  const ctx = useContext(GuardContext);
  return ctx?.requestLeave ?? ((go) => go());
}
