import { invoke } from "@tauri-apps/api/core";
import type { LibraryClient } from "./memory.ts";

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function asBytes(value: number[] | Uint8Array | ArrayBuffer): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return Uint8Array.from(value);
}

export function createTauriClient(root: string): LibraryClient {
  return {
    readText: (rel) => invoke<string | null>("library_read_text", { root, rel }),
    writeText: (rel, content) => invoke("library_write_text", { root, rel, content }),
    readBytes: async (rel) => {
      const value = await invoke<number[] | null>("library_read_bytes", { root, rel });
      return value ? asBytes(value) : null;
    },
    writeBytes: (rel, content) => invoke("library_write_bytes", { root, rel, content: Array.from(content) }),
    remove: (rel) => invoke("library_remove", { root, rel }),
    list: (rel) => invoke<string[]>("library_list", { root, rel }),
  };
}

export async function loadLibraryPath(): Promise<string | null> {
  return invoke<string | null>("app_config_load");
}

export async function saveLibraryPath(path: string): Promise<void> {
  await invoke("app_config_save", { path });
}

export async function ensureDir(path: string): Promise<void> {
  await invoke("ensure_dir", { path });
}

export async function exportFiles(dir: string, files: Array<{ name: string; bytes: number[] }>): Promise<void> {
  await invoke("export_files", { dir, files });
}

export async function openLibraryDir(): Promise<void> {
  await invoke("open_library_dir");
}
