import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createDraftStore, type CardDraft, type DraftStore } from "./drafts.ts";

interface DraftsApi {
  drafts: CardDraft[];
  refresh: () => Promise<void>;
  get: (id: string) => Promise<CardDraft | null>;
  save: (draft: CardDraft) => Promise<void>;
  discard: (id: string) => Promise<void>;
}

const DraftsContext = createContext<DraftsApi | null>(null);

export function DraftsProvider({ children, store }: { children: ReactNode; store?: DraftStore }) {
  const storeRef = useRef<DraftStore>(store ?? createDraftStore());
  const [drafts, setDrafts] = useState<CardDraft[]>([]);

  const refresh = useCallback(async () => {
    setDrafts(await storeRef.current.list());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const api = useMemo<DraftsApi>(() => ({
    drafts,
    refresh,
    get: (id) => storeRef.current.get(id),
    save: async (draft) => {
      await storeRef.current.put(draft);
      await refresh();
    },
    discard: async (id) => {
      await storeRef.current.remove(id);
      await refresh();
    },
  }), [drafts, refresh]);

  return <DraftsContext.Provider value={api}>{children}</DraftsContext.Provider>;
}

export function useDrafts(): DraftsApi {
  const value = useContext(DraftsContext);
  if (!value) throw new Error("Borradores no disponibles");
  return value;
}
