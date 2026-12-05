import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { handleLibraryRequest, libraryList, libraryReadText, resolveInside } from "./libraryDisk.ts";

const roots: string[] = [];

async function tempRoot(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "gran-library-"));
  roots.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => fs.rm(root, { recursive: true, force: true })));
});

describe("biblioteca en disco", () => {
  it("rechaza una ruta que sale de la carpeta", () => {
    expect(() => resolveInside("C:\\biblioteca", "domains/../../secreto.txt")).toThrow("Ruta no permitida");
  });

  it("guarda y lee un dominio", async () => {
    const root = await tempRoot();
    const url = new URL("http://gran.local/__gran/text?rel=domains/arcana.json");
    const saved = await handleLibraryRequest(root, "PUT", url, Buffer.from('{"name":"Arcana"}', "utf8"));
    expect(saved?.status).toBe(204);
    expect(await libraryReadText(root, "domains/arcana.json")).toBe('{"name":"Arcana"}');
    expect(await libraryList(root, "domains")).toEqual(["arcana.json"]);
  });

  it("borra una clase y lista lo que queda", async () => {
    const root = await tempRoot();
    await handleLibraryRequest(root, "PUT", new URL("http://gran.local/__gran/text?rel=classes/a.json"), Buffer.from("{}", "utf8"));
    await handleLibraryRequest(root, "PUT", new URL("http://gran.local/__gran/text?rel=classes/b.json"), Buffer.from("{}", "utf8"));
    const removed = await handleLibraryRequest(root, "DELETE", new URL("http://gran.local/__gran/file?rel=classes/a.json"), Buffer.alloc(0));
    expect(removed?.status).toBe(204);
    const listed = await handleLibraryRequest(root, "GET", new URL("http://gran.local/__gran/list?rel=classes"), Buffer.alloc(0));
    expect(listed && JSON.parse(listed.body.toString("utf8"))).toEqual(["b.json"]);
  });
});
