import { clamp } from "./geometry.ts";
import type { Adventurer, Card, Portrait } from "./types.ts";

export const FRAME_RATIO = 3 / 4;
export const PORTRAIT_MIN_SCALE = 1;
export const PORTRAIT_MAX_SCALE = 4;

export interface ImageSize {
  w: number;
  h: number;
}

export interface PortraitBox {
  w: number;
  h: number;
  left: number;
  top: number;
}

export function emptyPortrait(): Portrait {
  return { file: null, scale: 1, offsetX: 0, offsetY: 0 };
}

export function blankAdventurer(): Adventurer {
  return {
    id: crypto.randomUUID(),
    name: "",
    portrait: emptyPortrait(),
    cardIds: [],
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeAdventurer(item: Adventurer): Adventurer {
  const portrait = item.portrait ?? emptyPortrait();
  const scale = Number(portrait.scale);
  return {
    ...item,
    name: item.name ?? "",
    cardIds: Array.isArray(item.cardIds) ? item.cardIds.filter((id) => typeof id === "string") : [],
    portrait: {
      file: portrait.file ?? null,
      scale: clamp(Number.isFinite(scale) ? scale : 1, PORTRAIT_MIN_SCALE, PORTRAIT_MAX_SCALE),
      offsetX: Number.isFinite(Number(portrait.offsetX)) ? Number(portrait.offsetX) : 0,
      offsetY: Number.isFinite(Number(portrait.offsetY)) ? Number(portrait.offsetY) : 0,
    },
    updatedAt: item.updatedAt ?? "",
  };
}

export function coverRatios(natural: ImageSize, frameRatio = FRAME_RATIO): { w: number; h: number } {
  if (natural.w <= 0 || natural.h <= 0) return { w: 1, h: 1 };
  const imageRatio = natural.w / natural.h;
  if (imageRatio > frameRatio) return { w: imageRatio / frameRatio, h: 1 };
  return { w: 1, h: frameRatio / imageRatio };
}

export function portraitBox(portrait: Portrait, natural: ImageSize, frameRatio = FRAME_RATIO): PortraitBox {
  const cover = coverRatios(natural, frameRatio);
  const w = cover.w * portrait.scale;
  const h = cover.h * portrait.scale;
  return {
    w,
    h,
    left: (1 - w) / 2 + portrait.offsetX,
    top: (1 - h) / 2 + portrait.offsetY,
  };
}

export function clampPortrait(portrait: Portrait, natural: ImageSize | null, frameRatio = FRAME_RATIO): Portrait {
  const scale = clamp(portrait.scale, PORTRAIT_MIN_SCALE, PORTRAIT_MAX_SCALE);
  if (!natural) return { ...portrait, scale };
  const cover = coverRatios(natural, frameRatio);
  const maxX = Math.max(0, (cover.w * scale - 1) / 2);
  const maxY = Math.max(0, (cover.h * scale - 1) / 2);
  return {
    ...portrait,
    scale,
    offsetX: clamp(portrait.offsetX, -maxX, maxX),
    offsetY: clamp(portrait.offsetY, -maxY, maxY),
  };
}

export function zoomPortrait(
  portrait: Portrait,
  factor: number,
  focus: { x: number; y: number } | null,
  natural: ImageSize | null,
  frameRatio = FRAME_RATIO,
): Portrait {
  const scale = clamp(portrait.scale * factor, PORTRAIT_MIN_SCALE, PORTRAIT_MAX_SCALE);
  if (!natural || portrait.scale <= 0 || scale === portrait.scale) return clampPortrait({ ...portrait, scale }, natural, frameRatio);
  const cover = coverRatios(natural, frameRatio);
  const gain = scale / portrait.scale;
  const shifted = (offset: number, coverRatio: number, at: number) => {
    const left = (1 - coverRatio * portrait.scale) / 2 + offset;
    const next = at * (1 - gain) + left * gain;
    return next - (1 - coverRatio * scale) / 2;
  };
  return clampPortrait({
    ...portrait,
    scale,
    offsetX: shifted(portrait.offsetX, cover.w, focus?.x ?? 0.5),
    offsetY: shifted(portrait.offsetY, cover.h, focus?.y ?? 0.5),
  }, natural, frameRatio);
}

export function setPortraitScale(portrait: Portrait, scale: number, natural: ImageSize | null): Portrait {
  if (portrait.scale <= 0) return clampPortrait({ ...portrait, scale }, natural);
  return zoomPortrait(portrait, scale / portrait.scale, null, natural);
}

export function ownedCards(adventurer: Pick<Adventurer, "cardIds">, cards: Card[]): Card[] {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const seen = new Set<string>();
  const owned: Card[] = [];
  for (const id of adventurer.cardIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const card = byId.get(id);
    if (card) owned.push(card);
  }
  return owned;
}

export function toggleCardId(cardIds: string[], id: string): string[] {
  return cardIds.includes(id) ? cardIds.filter((item) => item !== id) : [...cardIds, id];
}

export function keptCardIds(cardIds: string[], existing: ReadonlySet<string>): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const id of cardIds) {
    if (!existing.has(id) || seen.has(id)) continue;
    seen.add(id);
    next.push(id);
  }
  return next;
}

export function sortedAdventurers<T extends Pick<Adventurer, "id" | "name">>(items: T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, "es") || a.id.localeCompare(b.id));
}

export function adventurerSignature(adventurer: Adventurer, portraitUrl: string | null): string {
  return JSON.stringify({
    name: adventurer.name,
    portrait: adventurer.portrait,
    cardIds: adventurer.cardIds,
    image: portraitUrl,
  });
}
