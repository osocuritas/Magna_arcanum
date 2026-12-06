import { describe, expect, it } from "vitest";
import worker, { type Bucket, type ListedObjects, type PutResult, type StoredObject } from "./index.ts";

const USER = "valdemar";
const PASSWORD = "clave-de-prueba";
const SECRET = "secreto-de-prueba-para-firmar";
const PAGE = 2;

interface Entry {
  bytes: Uint8Array;
  etag: string;
}

function hash(bytes: Uint8Array): string {
  let value = 2166136261;
  for (const byte of bytes) value = Math.imul(value ^ byte, 16777619);
  return (value >>> 0).toString(16).padStart(8, "0");
}

function toBytes(value: string | ArrayBuffer): Uint8Array {
  return typeof value === "string" ? new TextEncoder().encode(value) : new Uint8Array(value);
}

function stored(bytes: Uint8Array, etag: string): StoredObject {
  return {
    body: new Blob([Uint8Array.from(bytes)]).stream(),
    etag,
    httpEtag: `"${etag}"`,
    text: async () => new TextDecoder().decode(bytes),
  };
}

function createBucket(): Bucket & { keys(): string[] } {
  const files = new Map<string, Entry>();
  return {
    keys: () => [...files.keys()].sort(),
    async get(key) {
      const entry = files.get(key);
      return entry ? stored(entry.bytes, entry.etag) : null;
    },
    async put(key, value, options): Promise<PutResult | null> {
      const current = files.get(key);
      const expected = options?.onlyIf?.etagMatches;
      if (expected !== undefined && current?.etag !== expected) return null;
      const bytes = toBytes(value);
      const etag = hash(bytes);
      files.set(key, { bytes, etag });
      return { etag, httpEtag: `"${etag}"` };
    },
    async delete(keys) {
      for (const key of Array.isArray(keys) ? keys : [keys]) files.delete(key);
    },
    async list(options): Promise<ListedObjects> {
      const prefix = options?.prefix ?? "";
      const delimiter = options?.delimiter;
      const objects: ListedObjects["objects"] = [];
      const prefixes = new Set<string>();
      for (const key of [...files.keys()].filter((name) => name.startsWith(prefix)).sort()) {
        const rest = key.slice(prefix.length);
        const cut = delimiter ? rest.indexOf(delimiter) : -1;
        const entry = files.get(key);
        if (!entry) continue;
        if (cut >= 0) prefixes.add(prefix + rest.slice(0, cut + delimiter!.length));
        else objects.push({ key, etag: entry.etag, httpEtag: `"${entry.etag}"` });
      }
      const start = options?.cursor ? Number(options.cursor) : 0;
      const page = objects.slice(start, start + PAGE);
      const truncated = start + PAGE < objects.length;
      return {
        objects: page,
        delimitedPrefixes: truncated ? [] : [...prefixes].sort(),
        truncated,
        cursor: truncated ? String(start + PAGE) : undefined,
      };
    },
  };
}

function env(bucket: Bucket, configured = true) {
  return {
    LIBRARY: bucket,
    ASSETS: { fetch: async () => new Response("web") },
    ...(configured ? { AUTH_USER: USER, AUTH_PASSWORD: PASSWORD, AUTH_SECRET: SECRET } : {}),
  };
}

async function login(bucket: Bucket): Promise<string> {
  const response = await worker.fetch(new Request("https://gran.test/__gran/session", {
    method: "POST",
    body: JSON.stringify({ user: USER, password: PASSWORD }),
  }), env(bucket));
  const header = response.headers.get("set-cookie");
  if (response.status !== 204 || !header) throw new Error("No se pudo abrir la sesión de prueba");
  return header.split(";")[0];
}

function authed(path: string, cookie: string, init: RequestInit = {}): Request {
  const headers = new Headers(init.headers);
  headers.set("cookie", cookie);
  return new Request(`https://gran.test${path}`, { ...init, headers });
}

describe("biblioteca en la nube", () => {
  it("sin credenciales configuradas no deja entrar a nadie", async () => {
    const bucket = createBucket();
    const session = await worker.fetch(new Request("https://gran.test/__gran/session", {
      method: "POST",
      body: JSON.stringify({ user: USER, password: PASSWORD }),
    }), env(bucket, false));
    expect(session.status).toBe(503);
    const listed = await worker.fetch(new Request("https://gran.test/__gran/list?rel="), env(bucket, false));
    expect(listed.status).toBe(401);
  });

  it("cierra la biblioteca sin cookie y no escribe nada", async () => {
    const bucket = createBucket();
    const listed = await worker.fetch(new Request("https://gran.test/__gran/list?rel=cards"), env(bucket));
    expect(listed.status).toBe(401);
    const write = await worker.fetch(new Request("https://gran.test/__gran/text?rel=cards/a/card.json", { method: "PUT", body: "{}" }), env(bucket));
    expect(write.status).toBe(401);
    expect(bucket.keys()).toEqual([]);
  });

  it("rechaza una ruta que sale de la biblioteca", async () => {
    const bucket = createBucket();
    const cookie = await login(bucket);
    const response = await worker.fetch(authed("/__gran/text?rel=domains/../../secreto.txt", cookie), env(bucket));
    expect(response.status).toBe(400);
    expect(bucket.keys()).toEqual([]);
  });

  it("guarda, lista y borra una carpeta con todo lo que contiene", async () => {
    const bucket = createBucket();
    const cookie = await login(bucket);
    for (const name of ["a", "b", "c"]) {
      const saved = await worker.fetch(authed(`/__gran/text?rel=cards/${name}/card.json`, cookie, { method: "PUT", body: name }), env(bucket));
      expect(saved.status).toBe(204);
    }
    const listed = await worker.fetch(authed("/__gran/list?rel=cards", cookie), env(bucket));
    expect(await listed.json()).toEqual(["a", "b", "c"]);

    const removed = await worker.fetch(authed("/__gran/file?rel=cards/b", cookie, { method: "DELETE" }), env(bucket));
    expect(removed.status).toBe(204);
    expect(bucket.keys()).toEqual(["cards/a/card.json", "cards/c/card.json"]);
    const gone = await worker.fetch(authed("/__gran/text?rel=cards/b/card.json", cookie), env(bucket));
    expect(gone.status).toBe(404);
  });

  it("devuelve el índice y lee varios json en un lote", async () => {
    const bucket = createBucket();
    const cookie = await login(bucket);
    await worker.fetch(authed("/__gran/text?rel=domains/arcana.json", cookie, { method: "PUT", body: "{\"name\":\"Arcana\"}" }), env(bucket));
    await worker.fetch(authed("/__gran/text?rel=domains/codex.json", cookie, { method: "PUT", body: "{\"name\":\"Codex\"}" }), env(bucket));
    await worker.fetch(authed("/__gran/bytes?rel=logos/marca.png", cookie, { method: "PUT", body: new Uint8Array([1, 2, 3]) }), env(bucket));

    const index = await worker.fetch(authed("/__gran/index", cookie), env(bucket));
    const items = (await index.json()) as Array<{ key: string; etag: string }>;
    expect(items.map((item) => item.key).sort()).toEqual(["domains/arcana.json", "domains/codex.json", "logos/marca.png"]);
    const arcana = items.find((item) => item.key === "domains/arcana.json");
    const direct = await worker.fetch(authed("/__gran/text?rel=domains/arcana.json", cookie), env(bucket));
    expect(direct.headers.get("etag")).toBe(arcana?.etag);

    const batch = await worker.fetch(authed("/__gran/batch", cookie, {
      method: "POST",
      body: JSON.stringify({ keys: ["domains/codex.json", "domains/falta.json", "logos/marca.png"] }),
    }), env(bucket));
    expect(await batch.json()).toEqual({
      files: [
        { key: "domains/codex.json", text: "{\"name\":\"Codex\"}", etag: items.find((item) => item.key === "domains/codex.json")?.etag },
        { key: "domains/falta.json", text: null, etag: null },
        { key: "logos/marca.png", text: "\u0001\u0002\u0003", etag: items.find((item) => item.key === "logos/marca.png")?.etag },
      ],
    });

    const escaped = await worker.fetch(authed("/__gran/batch", cookie, {
      method: "POST",
      body: JSON.stringify({ keys: ["../secreto.txt"] }),
    }), env(bucket));
    expect(escaped.status).toBe(400);
    const tooMany = await worker.fetch(authed("/__gran/batch", cookie, {
      method: "POST",
      body: JSON.stringify({ keys: Array.from({ length: 101 }, (_item, index) => `domains/${index}.json`) }),
    }), env(bucket));
    expect(tooMany.status).toBe(400);
  });

  it("rechaza un guardado con un etag viejo y acepta el actual", async () => {
    const bucket = createBucket();
    const cookie = await login(bucket);
    const created = await worker.fetch(authed("/__gran/text?rel=folders.json", cookie, { method: "PUT", body: "{\"folders\":[]}" }), env(bucket));
    const first = created.headers.get("etag");
    expect(created.status).toBe(204);
    expect(first).toBeTruthy();

    const updated = await worker.fetch(authed("/__gran/text?rel=folders.json", cookie, {
      method: "PUT",
      headers: { "if-match": first! },
      body: "{\"folders\":[1]}",
    }), env(bucket));
    const second = updated.headers.get("etag");
    expect(updated.status).toBe(204);
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);

    const stale = await worker.fetch(authed("/__gran/text?rel=folders.json", cookie, {
      method: "PUT",
      headers: { "if-match": first! },
      body: "{\"folders\":[1,2]}",
    }), env(bucket));
    expect(stale.status).toBe(409);
    expect(await stale.text()).toMatch(/Recarga la biblioteca/);

    const current = await worker.fetch(authed("/__gran/text?rel=folders.json", cookie), env(bucket));
    expect(await current.text()).toBe("{\"folders\":[1]}");
    expect(current.headers.get("etag")).toBe(second);
  });
});
