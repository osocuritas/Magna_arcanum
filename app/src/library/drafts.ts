import type { Card } from "../model/types.ts";

export interface CardDraft {
  id: string;
  card: Card;
  image: string | null;
  imageTouched: boolean;
  isNew: boolean;
  savedSig: string | null;
  at: string;
}

export interface DraftStore {
  list(): Promise<CardDraft[]>;
  get(id: string): Promise<CardDraft | null>;
  put(draft: CardDraft): Promise<void>;
  remove(id: string): Promise<void>;
}

export function createMemoryDraftStore(seed: CardDraft[] = []): DraftStore {
  const drafts = new Map(seed.map((draft) => [draft.id, draft]));
  return {
    async list() {
      return [...drafts.values()].sort((a, b) => b.at.localeCompare(a.at));
    },
    async get(id) {
      return drafts.get(id) ?? null;
    },
    async put(draft) {
      drafts.set(draft.id, draft);
    },
    async remove(id) {
      drafts.delete(id);
    },
  };
}

const DB_NAME = "gran-arcanum";
const STORE = "drafts";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("No se pudo abrir el borrador"));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falló el borrador"));
  });
}

function createIndexedDraftStore(): DraftStore {
  let memory: DraftStore | null = null;
  let opening: Promise<IDBDatabase> | null = null;
  const fallback = () => (memory ??= createMemoryDraftStore());
  const database = () => {
    opening ??= openDb();
    return opening;
  };
  async function run<T>(op: (db: IDBDatabase) => Promise<T>, alt: (store: DraftStore) => Promise<T>): Promise<T> {
    if (memory) return alt(memory);
    try {
      return await op(await database());
    } catch {
      opening = null;
      return alt(fallback());
    }
  }
  return {
    list: () => run(async (db) => {
      const rows = await requestToPromise(db.transaction(STORE).objectStore(STORE).getAll() as IDBRequest<CardDraft[]>);
      return rows.sort((a, b) => b.at.localeCompare(a.at));
    }, (store) => store.list()),
    get: (id) => run(
      async (db) => (await requestToPromise(db.transaction(STORE).objectStore(STORE).get(id) as IDBRequest<CardDraft | undefined>)) ?? null,
      (store) => store.get(id),
    ),
    put: (draft) => run(async (db) => {
      await requestToPromise(db.transaction(STORE, "readwrite").objectStore(STORE).put(draft));
    }, (store) => store.put(draft)),
    remove: (id) => run(async (db) => {
      await requestToPromise(db.transaction(STORE, "readwrite").objectStore(STORE).delete(id));
    }, (store) => store.remove(id)),
  };
}

export function createDraftStore(): DraftStore {
  if (typeof indexedDB === "undefined") return createMemoryDraftStore();
  return createIndexedDraftStore();
}
