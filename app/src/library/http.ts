import type { LibraryClient } from "./memory.ts";

const UNREACHABLE = "No se pudo conectar con la biblioteca.";
const CONFLICT = "Alguien más ha guardado este elemento. Recarga la biblioteca.";
const BATCH_SIZE = 100;
const BATCH_LANES = 4;

export class LibraryConflict extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LibraryConflict";
  }
}

interface IndexedFile {
  key: string;
  etag: string;
}

interface BatchFile {
  key: string;
  text: string | null;
  etag: string | null;
}

export interface HttpLibraryHandlers {
  onSignedOut: () => void;
  onConflict: () => void;
}

function normalize(rel: string): string {
  return rel.replace(/\\/g, "/").replace(/^\/+/, "");
}

async function fail(response: Response): Promise<never> {
  const detail = (await response.text()).trim();
  throw new Error(detail || "No se pudo guardar la biblioteca");
}

async function mapPool<T>(items: readonly T[], limit: number, run: (item: T) => Promise<void>): Promise<void> {
  if (items.length === 0) return;
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next];
      next += 1;
      await run(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

export function createHttpLibraryClient({ onSignedOut, onConflict }: HttpLibraryHandlers): LibraryClient {
  const etags = new Map<string, string>();
  const queues = new Map<string, Promise<void>>();

  const send = async (url: string, init?: RequestInit) => {
    const response = await fetch(url, init).catch(() => null);
    if (!response) throw new Error(UNREACHABLE);
    if (response.status === 401) onSignedOut();
    if (response.status === 409) {
      const detail = (await response.text()).trim();
      onConflict();
      throw new LibraryConflict(detail || CONFLICT);
    }
    return response;
  };

  const remember = (rel: string, response: Response) => {
    const etag = response.headers.get("etag");
    const key = normalize(rel);
    if (etag) etags.set(key, etag);
    else etags.delete(key);
  };

  const enqueue = <T>(rel: string, run: () => Promise<T>): Promise<T> => {
    const key = normalize(rel);
    const previous = queues.get(key) ?? Promise.resolve();
    const current = previous.then(run, run);
    queues.set(key, current.then(() => undefined, () => undefined));
    return current;
  };

  const forget = (rel: string) => {
    const prefix = normalize(rel).replace(/\/$/, "");
    for (const key of [...etags.keys()]) {
      if (key === prefix || key.startsWith(`${prefix}/`)) etags.delete(key);
    }
  };

  return {
    async readText(rel) {
      const response = await send(`/__gran/text?rel=${encodeURIComponent(rel)}`);
      if (response.status === 404) {
        etags.delete(normalize(rel));
        return null;
      }
      if (!response.ok) return fail(response);
      remember(rel, response);
      return response.text();
    },
    async writeText(rel, content) {
      await enqueue(rel, async () => {
        const headers = new Headers();
        const etag = etags.get(normalize(rel));
        if (etag) headers.set("if-match", etag);
        const response = await send(`/__gran/text?rel=${encodeURIComponent(rel)}`, { method: "PUT", body: content, headers });
        if (!response.ok) return fail(response);
        remember(rel, response);
      });
    },
    async readBytes(rel) {
      const response = await send(`/__gran/bytes?rel=${encodeURIComponent(rel)}`);
      if (response.status === 404) {
        etags.delete(normalize(rel));
        return null;
      }
      if (!response.ok) return fail(response);
      remember(rel, response);
      return new Uint8Array(await response.arrayBuffer());
    },
    async writeBytes(rel, content) {
      await enqueue(rel, async () => {
        const body = new ArrayBuffer(content.byteLength);
        new Uint8Array(body).set(content);
        const headers = new Headers({ "content-type": "application/octet-stream" });
        const etag = etags.get(normalize(rel));
        if (etag) headers.set("if-match", etag);
        const response = await send(`/__gran/bytes?rel=${encodeURIComponent(rel)}`, { method: "PUT", headers, body });
        if (!response.ok) return fail(response);
        remember(rel, response);
      });
    },
    async remove(rel) {
      await enqueue(rel, async () => {
        const response = await send(`/__gran/file?rel=${encodeURIComponent(rel)}`, { method: "DELETE" });
        if (!response.ok) return fail(response);
        forget(rel);
      });
    },
    async list(rel) {
      const response = await send(`/__gran/list?rel=${encodeURIComponent(rel)}`);
      if (!response.ok) return fail(response);
      return response.json() as Promise<string[]>;
    },
    async preload() {
      const response = await send("/__gran/index");
      if (!response.ok) return fail(response);
      const listed = (await response.json()) as IndexedFile[];
      for (const item of listed) etags.set(item.key, item.etag);
      const texts: Record<string, string> = {};
      const batches: string[][] = [];
      const jsonKeys = listed.filter((item) => item.key.endsWith(".json")).map((item) => item.key);
      for (let start = 0; start < jsonKeys.length; start += BATCH_SIZE) batches.push(jsonKeys.slice(start, start + BATCH_SIZE));
      await mapPool(batches, BATCH_LANES, async (keys) => {
        const batch = await send("/__gran/batch", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ keys }),
        });
        if (!batch.ok) return fail(batch);
        const body = (await batch.json()) as { files: BatchFile[] };
        for (const file of body.files) {
          if (file.etag) etags.set(file.key, file.etag);
          if (file.text !== null) texts[file.key] = file.text;
        }
      });
      return { texts, keys: listed.map((item) => item.key) };
    },
  };
}

export async function sessionOpen(): Promise<boolean> {
  const response = await fetch("/__gran/session").catch(() => null);
  if (response?.status === 503) return fail(response);
  if (!response?.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error(UNREACHABLE);
  const body = (await response.json()) as { open?: unknown };
  return body.open === true;
}

export async function openSession(user: string, password: string): Promise<string | null> {
  const response = await fetch("/__gran/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ user, password }),
  }).catch(() => null);
  if (response?.ok) return null;
  if (response?.status === 401 || response?.status === 503) return (await response.text()).trim();
  return UNREACHABLE;
}

export async function closeSession(): Promise<void> {
  const response = await fetch("/__gran/session", { method: "DELETE" }).catch(() => null);
  if (!response) throw new Error(UNREACHABLE);
  if (!response.ok) return fail(response);
}
