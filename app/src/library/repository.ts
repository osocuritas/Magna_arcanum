import { normalizeAdventurer } from "../model/adventurer.ts";
import { defaultLayout, defaultSettings, normalizeCard, normalizeSeparator, normalizeTier, normalizeType } from "../model/defaults.ts";
import { SEEDED_ARMOR_TYPE_ID } from "../model/armor.ts";
import { ARMOR_SEED, EQUIPMENT_SEED, seedEquipment, seedSeparators, seedTypes } from "../model/seed.ts";
import type { Adventurer, Card, ClassIdentity, CustomFont, Domain, Folder, Layout, LibrarySnapshot, Separator, Settings, CardType, Tier } from "../model/types.ts";
import type { LibraryClient, LibraryPreload } from "./memory.ts";

function mime(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "svg") return "image/svg+xml";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  if (ext === "otf") return "font/otf";
  if (ext === "ttf") return "font/ttf";
  return "image/png";
}

export function bytesToDataUrl(bytes: Uint8Array, name: string): string {
  let binary = "";
  const size = 0x8000;
  for (let index = 0; index < bytes.length; index += size) {
    binary += String.fromCharCode(...bytes.subarray(index, index + size));
  }
  return `data:${mime(name)};base64,${btoa(binary)}`;
}

export function dataUrlToBytes(url: string): Uint8Array {
  const base64 = url.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function readJson<T>(client: LibraryClient, rel: string): Promise<T | null> {
  const text = await client.readText(rel);
  if (!text) return null;
  return JSON.parse(text) as T;
}

async function readDir<T extends { id: string }>(client: LibraryClient, folder: string): Promise<T[]> {
  const names = await client.list(folder);
  const items: T[] = [];
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    const item = await readJson<T>(client, `${folder}/${name}`);
    if (item) items.push(item);
  }
  return items;
}

export function cardImageRel(card: Card): string | null {
  return card.image.file ? `cards/${card.id}/${card.image.file}` : null;
}

export function portraitRel(adventurer: Adventurer): string | null {
  return adventurer.portrait.file ? `adventurers/${adventurer.id}/${adventurer.portrait.file}` : null;
}

async function readAdventurers(client: LibraryClient): Promise<Adventurer[]> {
  const names = await client.list("adventurers");
  const items: Adventurer[] = [];
  for (const name of names) {
    const item = await readJson<Adventurer>(client, `adventurers/${name}/adventurer.json`);
    if (item) items.push(normalizeAdventurer(item));
  }
  return items;
}

export async function writeSeed(client: LibraryClient): Promise<void> {
  await client.writeText("settings.json", JSON.stringify(defaultSettings(), null, 2));
  await client.writeText("layout.json", JSON.stringify(defaultLayout(), null, 2));
  await client.writeText("folders.json", JSON.stringify({ folders: [] }, null, 2));
  await client.writeText("fonts/index.json", JSON.stringify({ fonts: [] }, null, 2));
  for (const separator of seedSeparators()) {
    await client.writeText(`separators/${separator.id}.json`, JSON.stringify(separator, null, 2));
  }
  for (const type of seedTypes()) {
    await client.writeText(`card-types/${type.id}.json`, JSON.stringify(type, null, 2));
  }
}

function appliedSeeds(file: { applied?: unknown } | null): string[] {
  if (!file || !Array.isArray(file.applied)) return [];
  return file.applied.filter((item): item is string => typeof item === "string");
}

export async function ensureEquipmentSeed(client: LibraryClient): Promise<void> {
  const applied = appliedSeeds(await readJson<{ applied?: unknown }>(client, "seeds.json"));
  if (applied.includes(EQUIPMENT_SEED)) return;

  const { separators, types } = seedEquipment();
  const storedSeparators = await readDir<Separator>(client, "separators");
  const storedTypes = await readDir<CardType>(client, "card-types");
  const separatorIds = new Set(storedSeparators.map((item) => item.id));
  const typeIds = new Set(storedTypes.map((item) => item.id));
  const typeNames = new Set(storedTypes.map((item) => item.name.trim().toLocaleLowerCase("es")));

  for (const separator of separators) {
    if (separatorIds.has(separator.id)) continue;
    await saveJson(client, `separators/${separator.id}.json`, separator);
  }
  for (const type of types) {
    if (typeIds.has(type.id)) continue;
    if (typeNames.has(type.name.trim().toLocaleLowerCase("es"))) continue;
    await saveJson(client, `card-types/${type.id}.json`, type);
  }
  await saveJson(client, "seeds.json", { applied: [...applied, EQUIPMENT_SEED] });
}

export async function ensureArmorProfile(client: LibraryClient): Promise<void> {
  const applied = appliedSeeds(await readJson<{ applied?: unknown }>(client, "seeds.json"));
  if (applied.includes(ARMOR_SEED)) return;

  const rel = `card-types/${SEEDED_ARMOR_TYPE_ID}.json`;
  const type = await readJson<CardType>(client, rel);
  if (type) await saveJson(client, rel, { ...type, profile: "armor", usageMarks: true });
  await saveJson(client, "seeds.json", { applied: [...applied, ARMOR_SEED] });
}

function normalizeRel(rel: string): string {
  return rel.replace(/\\/g, "/").replace(/^\/+/, "");
}

function namesIn(keys: Iterable<string>, rel: string): string[] {
  const prefix = normalizeRel(rel).replace(/\/$/, "");
  const names = new Set<string>();
  for (const name of keys) {
    if (!prefix) {
      const head = name.split("/")[0];
      if (head) names.add(head);
      continue;
    }
    if (!name.startsWith(`${prefix}/`)) continue;
    const head = name.slice(prefix.length + 1).split("/")[0];
    if (head) names.add(head);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

function withPreload(client: LibraryClient, loaded: LibraryPreload): LibraryClient {
  const texts = { ...loaded.texts };
  const keys = new Set(loaded.keys.map(normalizeRel));
  return {
    async readText(rel) {
      return texts[normalizeRel(rel)] ?? null;
    },
    async writeText(rel, content) {
      await client.writeText(rel, content);
      const key = normalizeRel(rel);
      texts[key] = content;
      keys.add(key);
    },
    readBytes: (rel) => client.readBytes(rel),
    async writeBytes(rel, content) {
      await client.writeBytes(rel, content);
      keys.add(normalizeRel(rel));
    },
    async remove(rel) {
      await client.remove(rel);
      const prefix = normalizeRel(rel).replace(/\/$/, "");
      for (const key of [...keys]) {
        if (key === prefix || key.startsWith(`${prefix}/`)) {
          keys.delete(key);
          delete texts[key];
        }
      }
    },
    list: async (rel) => namesIn(keys, rel),
  };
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

export async function loadLibrary(client: LibraryClient): Promise<{ snapshot: LibrarySnapshot; blobs: Record<string, string> }> {
  const source = client.preload ? withPreload(client, await client.preload()) : client;
  const types = (await source.list("card-types")).filter((name) => name.endsWith(".json"));
  if (types.length === 0) await writeSeed(source);
  await ensureEquipmentSeed(source);
  await ensureArmorProfile(source);
  const settings = (await readJson<Settings>(source, "settings.json")) ?? defaultSettings();
  const layout = (await readJson<Layout>(source, "layout.json")) ?? defaultLayout();
  const folders = (await readJson<{ folders: Folder[] }>(source, "folders.json"))?.folders ?? [];
  const customFonts = (await readJson<{ fonts: CustomFont[] }>(source, "fonts/index.json"))?.fonts ?? [];
  const snapshot: LibrarySnapshot = {
    settings,
    layout,
    folders,
    domains: await readDir<Domain>(source, "domains"),
    classes: await readDir<ClassIdentity>(source, "classes"),
    tiers: (await readDir<Tier>(source, "tiers")).map(normalizeTier),
    separators: (await readDir<Separator>(source, "separators")).map(normalizeSeparator),
    cardTypes: (await readDir<CardType>(source, "card-types")).map(normalizeType),
    adventurers: await readAdventurers(source),
    cards: await readDir<Card>(source, "cards").then(async (listed) => {
      const cards: Card[] = [];
      for (const entry of listed) {
        if ("name" in entry && "typeId" in entry) cards.push(entry);
      }
      if (cards.length > 0) return cards.map(normalizeCard);
      const folders = await source.list("cards");
      const nested: Card[] = [];
      for (const folder of folders) {
        const card = await readJson<Card>(source, `cards/${folder}/card.json`);
        if (card) nested.push(card);
      }
      return nested.map(normalizeCard);
    }),
    customFonts,
  };
  const blobs: Record<string, string> = {};
  const rels: string[] = [];
  for (const card of snapshot.cards) {
    const rel = cardImageRel(card);
    if (rel) rels.push(rel);
  }
  for (const adventurer of snapshot.adventurers) {
    const rel = portraitRel(adventurer);
    if (rel) rels.push(rel);
  }
  for (const font of customFonts) {
    for (const rel of Object.values(font.files)) if (rel) rels.push(rel);
  }
  for (const name of await source.list("logos")) rels.push(`logos/${name}`);
  await mapPool(rels, 8, async (rel) => {
    const bytes = await source.readBytes(rel);
    if (bytes) blobs[rel] = bytesToDataUrl(bytes, rel);
  });
  return { snapshot, blobs };
}

export async function saveJson(client: LibraryClient, rel: string, value: unknown): Promise<void> {
  await client.writeText(rel, JSON.stringify(value, null, 2));
}
