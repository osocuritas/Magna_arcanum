import type { LibraryClient } from "./memory.ts";

async function fail(response: Response): Promise<never> {
  const detail = (await response.text()).trim();
  throw new Error(detail || "No se pudo guardar la biblioteca");
}

export function createHttpLibraryClient(): LibraryClient {
  return {
    async readText(rel) {
      const response = await fetch(`/__gran/text?rel=${encodeURIComponent(rel)}`);
      if (response.status === 404) return null;
      if (!response.ok) return fail(response);
      return response.text();
    },
    async writeText(rel, content) {
      const response = await fetch(`/__gran/text?rel=${encodeURIComponent(rel)}`, { method: "PUT", body: content });
      if (!response.ok) return fail(response);
    },
    async readBytes(rel) {
      const response = await fetch(`/__gran/bytes?rel=${encodeURIComponent(rel)}`);
      if (response.status === 404) return null;
      if (!response.ok) return fail(response);
      return new Uint8Array(await response.arrayBuffer());
    },
    async writeBytes(rel, content) {
      const body = new ArrayBuffer(content.byteLength);
      new Uint8Array(body).set(content);
      const response = await fetch(`/__gran/bytes?rel=${encodeURIComponent(rel)}`, {
        method: "PUT",
        headers: { "content-type": "application/octet-stream" },
        body,
      });
      if (!response.ok) return fail(response);
    },
    async remove(rel) {
      const response = await fetch(`/__gran/file?rel=${encodeURIComponent(rel)}`, { method: "DELETE" });
      if (!response.ok) return fail(response);
    },
    async list(rel) {
      const response = await fetch(`/__gran/list?rel=${encodeURIComponent(rel)}`);
      if (!response.ok) return fail(response);
      return response.json() as Promise<string[]>;
    },
  };
}

export async function browserLibraryRoot(): Promise<string | null> {
  if (!import.meta.env.DEV) return null;
  try {
    const response = await fetch("/__gran/root");
    if (!response.ok) return null;
    const body = (await response.json()) as { root?: unknown };
    return typeof body.root === "string" ? body.root : null;
  } catch {
    return null;
  }
}
