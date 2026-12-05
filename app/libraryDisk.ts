import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export function defaultLibraryRoot(): string {
  const home = process.env.USERPROFILE || os.homedir();
  return path.join(home, "Documents", "Gran Arcanum");
}

export function resolveInside(root: string, rel: string): string {
  if (rel.includes("\0")) throw new Error("Ruta no permitida");
  const base = path.resolve(root);
  const parts = rel.split(/[\\/]+/).filter((part) => part.length > 0 && part !== ".");
  if (parts.some((part) => part === "..")) throw new Error("Ruta no permitida");
  const full = path.resolve(base, ...parts);
  const relative = path.relative(base, full);
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Ruta no permitida");
  return full;
}

function missing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

export async function libraryReadText(root: string, rel: string): Promise<string | null> {
  try {
    return await fs.readFile(resolveInside(root, rel), "utf8");
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
}

export async function libraryWriteText(root: string, rel: string, content: string): Promise<void> {
  const file = resolveInside(root, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content, "utf8");
}

export async function libraryReadBytes(root: string, rel: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(resolveInside(root, rel));
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
}

export async function libraryWriteBytes(root: string, rel: string, content: Buffer): Promise<void> {
  const file = resolveInside(root, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content);
}

export async function libraryRemove(root: string, rel: string): Promise<void> {
  await fs.rm(resolveInside(root, rel), { recursive: true, force: true });
}

export async function libraryList(root: string, rel: string): Promise<string[]> {
  try {
    const names = await fs.readdir(resolveInside(root, rel));
    return names.sort((a, b) => a.localeCompare(b));
  } catch (error) {
    if (missing(error)) return [];
    throw error;
  }
}

export interface LibraryHttpResult {
  status: number;
  contentType: string;
  body: Buffer;
}

function text(status: number, value: string): LibraryHttpResult {
  return { status, contentType: "text/plain; charset=utf-8", body: Buffer.from(value, "utf8") };
}

function json(value: unknown): LibraryHttpResult {
  return {
    status: 200,
    contentType: "application/json; charset=utf-8",
    body: Buffer.from(JSON.stringify(value), "utf8"),
  };
}

export async function handleLibraryRequest(root: string, method: string, requestUrl: URL, rawBody: Buffer): Promise<LibraryHttpResult | null> {
  if (requestUrl.pathname !== "/__gran" && !requestUrl.pathname.startsWith("/__gran/")) return null;
  const action = requestUrl.pathname.slice("/__gran/".length);
  const rel = requestUrl.searchParams.get("rel") ?? "";
  try {
    if (action === "root" && method === "GET") {
      await fs.mkdir(root, { recursive: true });
      return json({ root });
    }
    if (action === "list" && method === "GET") return json(await libraryList(root, rel));
    if (!rel.trim()) return text(400, "Ruta no permitida");
    if (action === "text" && method === "GET") {
      const value = await libraryReadText(root, rel);
      return value === null ? text(404, "") : text(200, value);
    }
    if (action === "text" && method === "PUT") {
      await libraryWriteText(root, rel, rawBody.toString("utf8"));
      return text(204, "");
    }
    if (action === "bytes" && method === "GET") {
      const value = await libraryReadBytes(root, rel);
      if (!value) return text(404, "");
      return { status: 200, contentType: "application/octet-stream", body: value };
    }
    if (action === "bytes" && method === "PUT") {
      await libraryWriteBytes(root, rel, rawBody);
      return text(204, "");
    }
    if (action === "file" && method === "DELETE") {
      await libraryRemove(root, rel);
      return text(204, "");
    }
    return text(404, "No encontrado");
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo guardar la biblioteca";
    return text(message === "Ruta no permitida" ? 400 : 500, message);
  }
}
