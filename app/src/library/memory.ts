export interface LibraryPreload {
  texts: Record<string, string>;
  keys: string[];
}

export interface LibraryClient {
  readText(rel: string): Promise<string | null>;
  writeText(rel: string, content: string): Promise<void>;
  readBytes(rel: string): Promise<Uint8Array | null>;
  writeBytes(rel: string, content: Uint8Array): Promise<void>;
  remove(rel: string): Promise<void>;
  list(rel: string): Promise<string[]>;
  preload?(): Promise<LibraryPreload>;
}

function normalize(rel: string): string {
  return rel.replace(/\\/g, "/").replace(/^\/+/, "");
}

export function createMemoryClient(): LibraryClient {
  const files = new Map<string, string | Uint8Array>();
  return {
    async readText(rel) {
      const value = files.get(normalize(rel));
      return typeof value === "string" ? value : null;
    },
    async writeText(rel, content) {
      files.set(normalize(rel), content);
    },
    async readBytes(rel) {
      const value = files.get(normalize(rel));
      return value instanceof Uint8Array ? value : null;
    },
    async writeBytes(rel, content) {
      files.set(normalize(rel), content);
    },
    async remove(rel) {
      const prefix = normalize(rel).replace(/\/$/, "");
      for (const name of [...files.keys()]) {
        if (name === prefix || name.startsWith(`${prefix}/`)) files.delete(name);
      }
    },
    async list(rel) {
      const prefix = normalize(rel).replace(/\/$/, "");
      const names = new Set<string>();
      for (const name of files.keys()) {
        if (!prefix) {
          const [head] = name.split("/");
          if (head) names.add(head);
          continue;
        }
        if (!name.startsWith(`${prefix}/`)) continue;
        const [head] = name.slice(prefix.length + 1).split("/");
        if (head) names.add(head);
      }
      return [...names].sort();
    },
  };
}
