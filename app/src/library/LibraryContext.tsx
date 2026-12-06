import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { registerCustomFonts, resolveFont } from "../fonts.ts";
import { keptCardIds } from "../model/adventurer.ts";
import { normalizeCard, normalizeTier, normalizeType } from "../model/defaults.ts";
import { clamp } from "../model/geometry.ts";
import type { Adventurer, Card, CardType, ClassIdentity, CustomFont, Domain, Folder, Layout, LibrarySnapshot, Separator, Settings, Tier } from "../model/types.ts";
import { BUILTIN_LOGOS, TIER_LOGOS } from "../pieces/catalog.ts";
import { closeSession, createHttpLibraryClient, openSession, sessionOpen } from "./http.ts";
import { createMemoryClient, type LibraryClient } from "./memory.ts";
import { bytesToDataUrl, cardImageRel, dataUrlToBytes, loadLibrary, portraitRel, saveJson } from "./repository.ts";

type Access = "checking" | "login" | "open";

interface LibraryApi {
  ready: boolean;
  error: string | null;
  access: Access;
  snapshot: LibrarySnapshot;
  blobs: Record<string, string>;
  fontFamily: string;
  fontWarning: string | null;
  logoChoices: string[];
  tierLogoChoices: string[];
  saveDomain: (domain: Domain) => Promise<string | null>;
  deleteDomain: (id: string) => Promise<(() => Promise<void>) | null>;
  saveTier: (tier: Tier) => Promise<string | null>;
  deleteTier: (id: string) => Promise<(() => Promise<void>) | null>;
  saveClass: (item: ClassIdentity) => Promise<string | null>;
  deleteClass: (id: string) => Promise<(() => Promise<void>) | null>;
  saveSeparator: (item: Separator) => Promise<string | null>;
  deleteSeparator: (id: string) => Promise<(() => Promise<void>) | null>;
  saveType: (item: CardType) => Promise<string | null>;
  deleteType: (id: string) => Promise<(() => Promise<void>) | null>;
  saveFolder: (item: Folder) => Promise<string | null>;
  deleteFolder: (id: string) => Promise<(() => Promise<void>) | null>;
  saveCard: (card: Card, imageDataUrl?: string | null) => Promise<void>;
  deleteCard: (id: string) => Promise<(() => Promise<void>) | null>;
  saveAdventurer: (adventurer: Adventurer, portraitDataUrl?: string | null) => Promise<string | null>;
  deleteAdventurer: (id: string) => Promise<(() => Promise<void>) | null>;
  duplicateCard: (id: string) => Promise<void>;
  moveCards: (ids: string[], folderId: string | null) => Promise<void>;
  saveSettings: (settings: Settings) => Promise<void>;
  saveLayout: (layout: Layout) => Promise<void>;
  importLogo: (fileName: string, bytes: Uint8Array) => Promise<string>;
  importFont: (font: CustomFont, files: Array<{ rel: string; bytes: Uint8Array }>) => Promise<void>;
  signIn: (user: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  conflict: boolean;
  reload: () => Promise<void>;
  dismissConflict: () => void;
}

const LibraryContext = createContext<LibraryApi | null>(null);
const SESSION_ENDED = "Tu sesión ha terminado. Vuelve a entrar.";

function emptySnapshot(): LibrarySnapshot {
  return {
    settings: { borderPx: 3, darken: 0.2, gold: "#fdec8d", fontFamilyId: "source-sans-3", bodyDefaultPx: 26 },
    layout: {
      logo1: { x: 75, y: 30, w: 72, h: 72 },
      logo2: { x: 75, y: 118, w: 72, h: 72 },
      textPadding: { left: 40, right: 40, top: 16, bottom: 40 },
      titleMaxPx: 28,
      bodyDefaultPx: 26,
      costNumberPx: 32,
    },
    folders: [],
    domains: [],
    classes: [],
    tiers: [],
    separators: [],
    cardTypes: [],
    cards: [],
    adventurers: [],
    customFonts: [],
  };
}

function sameName(items: Array<{ id: string; name: string }>, item: { id: string; name: string }): string | null {
  const name = item.name.trim();
  if (!name) return "El nombre es obligatorio.";
  const clash = items.some((other) => other.id !== item.id && other.name.trim().toLocaleLowerCase("es") === name.toLocaleLowerCase("es"));
  return clash ? "Ya existe otro elemento con ese nombre." : null;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const clientRef = useRef<LibraryClient>(createMemoryClient());
  const snapshotRef = useRef<LibrarySnapshot>(emptySnapshot());
  const [snapshot, setSnapshot] = useState<LibrarySnapshot>(emptySnapshot);
  const [blobs, setBlobs] = useState<Record<string, string>>({});
  const blobsRef = useRef(blobs);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [access, setAccess] = useState<Access>("checking");
  const [conflict, setConflict] = useState(false);

  const applyLoaded = async (client: LibraryClient) => {
    clientRef.current = client;
    const loaded = await loadLibrary(client);
    setSnapshot(loaded.snapshot);
    setBlobs(loaded.blobs);
    setError(null);
  };

  const closeLibrary = (message: string | null) => {
    clientRef.current = createMemoryClient();
    snapshotRef.current = emptySnapshot();
    setSnapshot(snapshotRef.current);
    setBlobs({});
    setError(message);
    setConflict(false);
    setAccess("login");
  };

  const openShared = async () => {
    setAccess("open");
    setConflict(false);
    await applyLoaded(createHttpLibraryClient({
      onSignedOut: () => closeLibrary(SESSION_ENDED),
      onConflict: () => setConflict(true),
    }));
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const open = await sessionOpen().catch((caught: unknown) => {
          setError(caught instanceof Error ? caught.message : "No se pudo abrir la biblioteca");
          return false;
        });
        if (!active) return;
        if (open) await openShared();
        else setAccess("login");
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "No se pudo abrir la biblioteca");
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void registerCustomFonts(snapshot.customFonts, blobs);
  }, [blobs, snapshot.customFonts]);

  const font = resolveFont(snapshot.settings.fontFamilyId, snapshot.customFonts);
  const importedLogos = useMemo(
    () => Object.keys(blobs).filter((rel) => rel.startsWith("logos/")).map((rel) => rel.slice("logos/".length)),
    [blobs],
  );
  const logoChoices = useMemo(() => [...BUILTIN_LOGOS, ...importedLogos], [importedLogos]);
  const tierLogoChoices = useMemo(() => [...TIER_LOGOS, ...importedLogos], [importedLogos]);

  snapshotRef.current = snapshot;
  blobsRef.current = blobs;
  const replace = (recipe: (current: LibrarySnapshot) => LibrarySnapshot) => {
    const next = recipe(snapshotRef.current);
    snapshotRef.current = next;
    setSnapshot(next);
  };

  const api = useMemo<LibraryApi>(() => {
    const client = () => clientRef.current;
    return {
      ready,
      error,
      access,
      snapshot,
      blobs,
      fontFamily: font.family,
      fontWarning: font.warning,
      logoChoices,
      tierLogoChoices,
      async saveDomain(domain) {
        const problem = sameName(snapshot.domains, domain);
        if (problem) return problem;
        if (!/^#[0-9a-fA-F]{6}$/.test(domain.color)) return "El color tiene que ser un hex de seis dígitos.";
        if (!domain.logoFile) return "Elige un logotipo.";
        await saveJson(client(), `domains/${domain.id}.json`, domain);
        replace((current) => ({
          ...current,
          domains: current.domains.some((item) => item.id === domain.id)
            ? current.domains.map((item) => (item.id === domain.id ? domain : item))
            : [...current.domains, domain],
        }));
        return null;
      },
      async deleteDomain(id) {
        const domain = snapshot.domains.find((item) => item.id === id);
        if (!domain) return null;
        await client().remove(`domains/${id}.json`);
        replace((current) => ({ ...current, domains: current.domains.filter((item) => item.id !== id) }));
        return async () => {
          await saveJson(client(), `domains/${domain.id}.json`, domain);
          replace((current) => (current.domains.some((item) => item.id === domain.id) ? current : { ...current, domains: [...current.domains, domain] }));
        };
      },
      async saveTier(tier) {
        const problem = sameName(snapshot.tiers, tier);
        if (problem) return problem;
        if (!/^#[0-9a-fA-F]{6}$/.test(tier.color)) return "El color tiene que ser un hex de seis dígitos.";
        const level = Math.round(Number(tier.level));
        if (!Number.isInteger(level) || level < 1 || level > 5) return "El nivel tiene que ser del 1 al 5.";
        if (snapshot.tiers.some((other) => other.id !== tier.id && other.level === level)) return "Ya hay otro tier con ese nivel.";
        const stored = normalizeTier({ ...tier, level });
        await saveJson(client(), `tiers/${stored.id}.json`, stored);
        replace((current) => ({
          ...current,
          tiers: current.tiers.some((item) => item.id === stored.id)
            ? current.tiers.map((item) => (item.id === stored.id ? stored : item))
            : [...current.tiers, stored],
        }));
        return null;
      },
      async deleteTier(id) {
        const tier = snapshot.tiers.find((item) => item.id === id);
        if (!tier) return null;
        await client().remove(`tiers/${id}.json`);
        replace((current) => ({ ...current, tiers: current.tiers.filter((item) => item.id !== id) }));
        return async () => {
          await saveJson(client(), `tiers/${tier.id}.json`, tier);
          replace((current) => (current.tiers.some((item) => item.id === tier.id) ? current : { ...current, tiers: [...current.tiers, tier] }));
        };
      },
      async saveClass(item) {
        const problem = sameName(snapshot.classes, item);
        if (problem) return problem;
        if (!item.primaryDomainId || !item.secondaryDomainId) return "Elige los dos dominios.";
        if (item.primaryDomainId === item.secondaryDomainId) return "El primario y el secundario tienen que ser distintos.";
        await saveJson(client(), `classes/${item.id}.json`, item);
        replace((current) => ({
          ...current,
          classes: current.classes.some((entry) => entry.id === item.id)
            ? current.classes.map((entry) => (entry.id === item.id ? item : entry))
            : [...current.classes, item],
        }));
        return null;
      },
      async deleteClass(id) {
        const item = snapshot.classes.find((entry) => entry.id === id);
        if (!item) return null;
        await client().remove(`classes/${id}.json`);
        replace((current) => ({ ...current, classes: current.classes.filter((entry) => entry.id !== id) }));
        return async () => {
          await saveJson(client(), `classes/${item.id}.json`, item);
          replace((current) => (current.classes.some((entry) => entry.id === item.id) ? current : { ...current, classes: [...current.classes, item] }));
        };
      },
      async saveSeparator(item) {
        const problem = sameName(snapshot.separators, item);
        if (problem) return problem;
        await saveJson(client(), `separators/${item.id}.json`, item);
        replace((current) => ({
          ...current,
          separators: current.separators.some((entry) => entry.id === item.id)
            ? current.separators.map((entry) => (entry.id === item.id ? item : entry))
            : [...current.separators, item],
        }));
        return null;
      },
      async deleteSeparator(id) {
        const item = snapshot.separators.find((entry) => entry.id === id);
        if (!item) return null;
        await client().remove(`separators/${id}.json`);
        replace((current) => ({ ...current, separators: current.separators.filter((entry) => entry.id !== id) }));
        return async () => {
          await saveJson(client(), `separators/${item.id}.json`, item);
          replace((current) => (current.separators.some((entry) => entry.id === item.id) ? current : { ...current, separators: [...current.separators, item] }));
        };
      },
      async saveType(item) {
        const problem = sameName(snapshot.cardTypes, item);
        if (problem) return problem;
        if (!item.separatorId) return "Elige un separador.";
        const stored = normalizeType(item);
        await saveJson(client(), `card-types/${stored.id}.json`, stored);
        replace((current) => ({
          ...current,
          cardTypes: current.cardTypes.some((entry) => entry.id === stored.id)
            ? current.cardTypes.map((entry) => (entry.id === stored.id ? stored : entry))
            : [...current.cardTypes, stored],
        }));
        return null;
      },
      async deleteType(id) {
        const item = snapshot.cardTypes.find((entry) => entry.id === id);
        if (!item) return null;
        await client().remove(`card-types/${id}.json`);
        replace((current) => ({ ...current, cardTypes: current.cardTypes.filter((entry) => entry.id !== id) }));
        return async () => {
          await saveJson(client(), `card-types/${item.id}.json`, item);
          replace((current) => (current.cardTypes.some((entry) => entry.id === item.id) ? current : { ...current, cardTypes: [...current.cardTypes, item] }));
        };
      },
      async saveFolder(item) {
        const problem = sameName(snapshot.folders, item);
        if (problem) return problem;
        const folders = snapshot.folders.some((entry) => entry.id === item.id)
          ? snapshot.folders.map((entry) => (entry.id === item.id ? item : entry))
          : [...snapshot.folders, item];
        await saveJson(client(), "folders.json", { folders });
        replace((current) => ({ ...current, folders }));
        return null;
      },
      async deleteFolder(id) {
        const folder = snapshot.folders.find((item) => item.id === id);
        if (!folder) return null;
        const affected = snapshot.cards.filter((card) => card.folderId === id).map((card) => card.id);
        const folders = snapshot.folders.filter((item) => item.id !== id);
        const cards = snapshot.cards.map((card) => (affected.includes(card.id) ? { ...card, folderId: null } : card));
        await saveJson(client(), "folders.json", { folders });
        for (const card of cards) {
          if (affected.includes(card.id)) await saveJson(client(), `cards/${card.id}/card.json`, card);
        }
        replace((current) => ({
          ...current,
          folders: current.folders.filter((item) => item.id !== id),
          cards: current.cards.map((card) => (affected.includes(card.id) ? { ...card, folderId: null } : card)),
        }));
        return async () => {
          const latest = snapshotRef.current;
          const nextFolders = latest.folders.some((item) => item.id === folder.id) ? latest.folders : [...latest.folders, folder];
          const nextCards = latest.cards.map((card) => (affected.includes(card.id) ? { ...card, folderId: folder.id } : card));
          await saveJson(client(), "folders.json", { folders: nextFolders });
          for (const card of nextCards) {
            if (affected.includes(card.id)) await saveJson(client(), `cards/${card.id}/card.json`, card);
          }
          replace((current) => ({
            ...current,
            folders: current.folders.some((item) => item.id === folder.id) ? current.folders : [...current.folders, folder],
            cards: current.cards.map((card) => (affected.includes(card.id) ? { ...card, folderId: folder.id } : card)),
          }));
        };
      },
      async saveCard(card, imageDataUrl) {
        const stored = normalizeCard(card);
        const previous = snapshot.cards.find((item) => item.id === stored.id);
        const nextBlobs = { ...blobs };
        if (previous?.image.file && previous.image.file !== stored.image.file) {
          const oldRel = `cards/${stored.id}/${previous.image.file}`;
          await client().remove(oldRel);
          delete nextBlobs[oldRel];
        }
        if (imageDataUrl && stored.image.file) {
          const rel = `cards/${stored.id}/${stored.image.file}`;
          if (nextBlobs[rel] !== imageDataUrl) {
            await client().writeBytes(rel, dataUrlToBytes(imageDataUrl));
            nextBlobs[rel] = imageDataUrl;
          }
        }
        await saveJson(client(), `cards/${stored.id}/card.json`, stored);
        blobsRef.current = nextBlobs;
        setBlobs(nextBlobs);
        replace((current) => ({
          ...current,
          cards: current.cards.some((item) => item.id === stored.id)
            ? current.cards.map((item) => (item.id === stored.id ? stored : item))
            : [...current.cards, stored],
        }));
      },
      async deleteCard(id) {
        const card = snapshot.cards.find((item) => item.id === id);
        if (!card) return null;
        const rel = cardImageRel(card);
        const image = rel ? blobs[rel] ?? null : null;
        await client().remove(`cards/${id}`);
        setBlobs((current) => {
          const next = { ...current };
          for (const key of Object.keys(next)) if (key.startsWith(`cards/${id}/`)) delete next[key];
          return next;
        });
        replace((current) => ({ ...current, cards: current.cards.filter((item) => item.id !== id) }));
        return async () => {
          if (image && card.image.file) {
            const nextRel = `cards/${card.id}/${card.image.file}`;
            await client().writeBytes(nextRel, dataUrlToBytes(image));
            setBlobs((current) => ({ ...current, [nextRel]: image }));
          }
          await saveJson(client(), `cards/${card.id}/card.json`, card);
          replace((current) => (current.cards.some((item) => item.id === card.id) ? current : { ...current, cards: [...current.cards, card] }));
        };
      },
      async saveAdventurer(adventurer, portraitDataUrl) {
        const named = { ...adventurer, name: adventurer.name.trim() };
        const problem = sameName(snapshot.adventurers, named);
        if (problem) return problem;
        const known = new Set(snapshot.cards.map((card) => card.id));
        const stored: Adventurer = {
          ...named,
          cardIds: keptCardIds(named.cardIds, known),
          updatedAt: new Date().toISOString(),
        };
        const previous = snapshot.adventurers.find((item) => item.id === stored.id);
        const nextBlobs = { ...blobs };
        if (previous?.portrait.file && previous.portrait.file !== stored.portrait.file) {
          const oldRel = `adventurers/${stored.id}/${previous.portrait.file}`;
          await client().remove(oldRel);
          delete nextBlobs[oldRel];
        }
        if (portraitDataUrl && stored.portrait.file) {
          const rel = portraitRel(stored);
          if (rel && nextBlobs[rel] !== portraitDataUrl) {
            await client().writeBytes(rel, dataUrlToBytes(portraitDataUrl));
            nextBlobs[rel] = portraitDataUrl;
          }
        }
        await saveJson(client(), `adventurers/${stored.id}/adventurer.json`, stored);
        blobsRef.current = nextBlobs;
        setBlobs(nextBlobs);
        replace((current) => ({
          ...current,
          adventurers: current.adventurers.some((item) => item.id === stored.id)
            ? current.adventurers.map((item) => (item.id === stored.id ? stored : item))
            : [...current.adventurers, stored],
        }));
        return null;
      },
      async deleteAdventurer(id) {
        const item = snapshot.adventurers.find((entry) => entry.id === id);
        if (!item) return null;
        const rel = portraitRel(item);
        const image = rel ? blobs[rel] ?? null : null;
        await client().remove(`adventurers/${id}`);
        setBlobs((current) => {
          const next = { ...current };
          for (const key of Object.keys(next)) if (key.startsWith(`adventurers/${id}/`)) delete next[key];
          return next;
        });
        replace((current) => ({ ...current, adventurers: current.adventurers.filter((entry) => entry.id !== id) }));
        return async () => {
          if (image && item.portrait.file) {
            const nextRel = `adventurers/${item.id}/${item.portrait.file}`;
            await client().writeBytes(nextRel, dataUrlToBytes(image));
            setBlobs((current) => ({ ...current, [nextRel]: image }));
          }
          await saveJson(client(), `adventurers/${item.id}/adventurer.json`, item);
          replace((current) => (current.adventurers.some((entry) => entry.id === item.id) ? current : { ...current, adventurers: [...current.adventurers, item] }));
        };
      },
      async duplicateCard(id) {
        const source = snapshotRef.current.cards.find((item) => item.id === id);
        if (!source) return;
        const copy: Card = {
          ...structuredClone(source),
          id: crypto.randomUUID(),
          name: `${source.name} copia`,
          updatedAt: new Date().toISOString(),
        };
        const rel = cardImageRel(source);
        const imageDataUrl = rel ? blobsRef.current[rel] : undefined;
        if (imageDataUrl && copy.image.file) {
          const nextRel = `cards/${copy.id}/${copy.image.file}`;
          await client().writeBytes(nextRel, dataUrlToBytes(imageDataUrl));
          blobsRef.current = { ...blobsRef.current, [nextRel]: imageDataUrl };
          setBlobs(blobsRef.current);
        }
        await saveJson(client(), `cards/${copy.id}/card.json`, copy);
        replace((current) => ({ ...current, cards: [...current.cards, copy] }));
      },
      async moveCards(ids, folderId) {
        const stamp = new Date().toISOString();
        for (const card of snapshotRef.current.cards) {
          if (ids.includes(card.id) && card.folderId !== folderId) {
            await saveJson(client(), `cards/${card.id}/card.json`, { ...card, folderId, updatedAt: stamp });
          }
        }
        replace((current) => ({
          ...current,
          cards: current.cards.map((card) => (ids.includes(card.id) ? { ...card, folderId, updatedAt: stamp } : card)),
        }));
      },
      async saveSettings(settings) {
        const next: Settings = {
          ...settings,
          borderPx: Math.round(clamp(settings.borderPx, 0, 12)),
          darken: clamp(settings.darken, 0, 0.5),
          bodyDefaultPx: Math.round(clamp(settings.bodyDefaultPx, 8, 72)),
        };
        await saveJson(client(), "settings.json", next);
        replace((current) => ({ ...current, settings: next }));
      },
      async saveLayout(layout) {
        await saveJson(client(), "layout.json", layout);
        replace((current) => ({ ...current, layout }));
      },
      async importLogo(fileName, bytes) {
        const safe = fileName.replace(/[\\/:*?"<>|]/g, "");
        const rel = `logos/${safe}`;
        await client().writeBytes(rel, bytes);
        setBlobs((current) => ({ ...current, [rel]: bytesToDataUrl(bytes, safe) }));
        return safe;
      },
      async importFont(font, files) {
        for (const file of files) {
          await client().writeBytes(file.rel, file.bytes);
        }
        const fonts = snapshot.customFonts.some((item) => item.id === font.id)
          ? snapshot.customFonts.map((item) => (item.id === font.id ? font : item))
          : [...snapshot.customFonts, font];
        await saveJson(client(), "fonts/index.json", { fonts });
        setBlobs((current) => {
          const next = { ...current };
          for (const file of files) next[file.rel] = bytesToDataUrl(file.bytes, file.rel);
          return next;
        });
        replace((current) => ({ ...current, customFonts: fonts }));
      },
      async signIn(user, password) {
        const problem = await openSession(user, password);
        if (problem) return problem;
        setReady(false);
        try {
          await openShared();
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "No se pudo abrir la biblioteca");
        } finally {
          setReady(true);
        }
        return null;
      },
      async signOut() {
        await closeSession();
        closeLibrary(null);
      },
      conflict,
      async reload() {
        setConflict(false);
        try {
          await applyLoaded(clientRef.current);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "No se pudo abrir la biblioteca");
        }
      },
      dismissConflict() {
        setConflict(false);
      },
    };
  }, [access, blobs, conflict, error, font.family, font.warning, logoChoices, ready, snapshot, tierLogoChoices]);

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryApi {
  const value = useContext(LibraryContext);
  if (!value) throw new Error("Biblioteca no disponible");
  return value;
}
