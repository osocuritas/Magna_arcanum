import { authConfig, handleSession, hasSession, SIGNED_OUT } from "../session.ts";

export interface StoredObject {
  body: ReadableStream;
  etag: string;
  httpEtag: string;
  text(): Promise<string>;
}

export interface ListedObject {
  key: string;
  etag: string;
  httpEtag: string;
}

export interface ListedObjects {
  objects: ListedObject[];
  delimitedPrefixes: string[];
  truncated: boolean;
  cursor?: string;
}

export interface PutResult {
  etag: string;
  httpEtag: string;
}

export interface Bucket {
  get(key: string): Promise<StoredObject | null>;
  put(key: string, value: string | ArrayBuffer, options?: { onlyIf?: { etagMatches?: string } }): Promise<PutResult | null>;
  delete(keys: string | string[]): Promise<void>;
  list(options?: { prefix?: string; delimiter?: string; cursor?: string }): Promise<ListedObjects>;
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  LIBRARY: Bucket;
  AUTH_USER?: string;
  AUTH_PASSWORD?: string;
  AUTH_SECRET?: string;
}

const CONFLICT = "Alguien más ha guardado este elemento. Recarga la biblioteca.";
const BATCH_LIMIT = 100;

function text(status: number, value = ""): Response {
  return new Response(status === 204 ? null : value, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

function libraryKey(rel: string): string | null {
  if (rel.includes("\0")) return null;
  const parts = rel.split(/[\\/]+/).filter((part) => part.length > 0 && part !== ".");
  return parts.includes("..") ? null : parts.join("/");
}

function etagToken(header: string): string | null {
  const value = header.trim();
  const quoted = /^(?:W\/)?"([^"]*)"$/.exec(value);
  if (quoted) return quoted[1];
  return value.length > 0 && !value.includes(",") ? value : null;
}

async function listNames(bucket: Bucket, key: string): Promise<string[]> {
  const prefix = key ? `${key}/` : "";
  const names = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, delimiter: "/", cursor });
    for (const item of page.objects) names.add(item.key.slice(prefix.length));
    for (const folder of page.delimitedPrefixes) names.add(folder.slice(prefix.length, -1));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return [...names].sort((a, b) => a.localeCompare(b));
}

async function listIndex(bucket: Bucket): Promise<Array<{ key: string; etag: string }>> {
  const items: Array<{ key: string; etag: string }> = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ cursor });
    for (const item of page.objects) items.push({ key: item.key, etag: item.httpEtag });
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return items;
}

async function removeTree(bucket: Bucket, key: string): Promise<void> {
  const keys = [key];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: `${key}/`, cursor });
    keys.push(...page.objects.map((item) => item.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  for (let start = 0; start < keys.length; start += 1000) await bucket.delete(keys.slice(start, start + 1000));
}

async function store(bucket: Bucket, request: Request, key: string, value: string | ArrayBuffer): Promise<Response> {
  const match = request.headers.get("if-match");
  const etag = match ? etagToken(match) : null;
  if (match && etag === null) return text(400, "ETag no válido");
  const stored = etag
    ? await bucket.put(key, value, { onlyIf: { etagMatches: etag } })
    : await bucket.put(key, value);
  if (!stored) return text(409, CONFLICT);
  return new Response(null, { status: 204, headers: { etag: stored.httpEtag } });
}

async function handleBatch(bucket: Bucket, request: Request): Promise<Response> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return text(400, "Petición no válida");
  }
  const keys = parsed && typeof parsed === "object" && "keys" in parsed ? parsed.keys : null;
  if (!Array.isArray(keys) || keys.length > BATCH_LIMIT || keys.some((key) => typeof key !== "string")) return text(400, "Petición no válida");
  const safe = keys.map((key) => libraryKey(key));
  if (safe.some((key) => !key)) return text(400, "Ruta no permitida");
  const objects = await Promise.all(safe.map((key) => bucket.get(key!)));
  const files = await Promise.all(objects.map(async (object, index) => ({
    key: safe[index],
    text: object ? await object.text() : null,
    etag: object ? object.httpEtag : null,
  })));
  return Response.json({ files });
}

async function handleLibrary(bucket: Bucket, request: Request, url: URL): Promise<Response> {
  const action = url.pathname.slice("/__gran/".length);
  if (action === "index" && request.method === "GET") return Response.json(await listIndex(bucket));
  if (action === "batch" && request.method === "POST") return handleBatch(bucket, request);
  const key = libraryKey(url.searchParams.get("rel") ?? "");
  if (key === null) return text(400, "Ruta no permitida");
  if (action === "list" && request.method === "GET") return Response.json(await listNames(bucket, key));
  if (!key) return text(400, "Ruta no permitida");
  if (action === "text" && request.method === "GET") {
    const object = await bucket.get(key);
    return object
      ? new Response(await object.text(), { headers: { "content-type": "text/plain; charset=utf-8", etag: object.httpEtag } })
      : text(404);
  }
  if (action === "text" && request.method === "PUT") return store(bucket, request, key, await request.text());
  if (action === "bytes" && request.method === "GET") {
    const object = await bucket.get(key);
    return object
      ? new Response(object.body, { headers: { "content-type": "application/octet-stream", etag: object.httpEtag } })
      : text(404);
  }
  if (action === "bytes" && request.method === "PUT") return store(bucket, request, key, await request.arrayBuffer());
  if (action === "file" && request.method === "DELETE") {
    await removeTree(bucket, key);
    return text(204);
  }
  return text(404, "No encontrado");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== "/__gran" && !url.pathname.startsWith("/__gran/")) return env.ASSETS.fetch(request);

    const auth = authConfig(env);
    const cookie = request.headers.get("cookie");
    if (url.pathname === "/__gran/session") {
      const reply = await handleSession(auth, { method: request.method, secure: url.protocol === "https:", cookie, body: await request.text() });
      return new Response(reply.status === 204 ? null : reply.body, { status: reply.status, headers: reply.headers });
    }
    if (!(await hasSession(auth, cookie))) return text(401, SIGNED_OUT);
    try {
      return await handleLibrary(env.LIBRARY, request, url);
    } catch (error) {
      return text(500, error instanceof Error ? error.message : "No se pudo guardar la biblioteca");
    }
  },
};
