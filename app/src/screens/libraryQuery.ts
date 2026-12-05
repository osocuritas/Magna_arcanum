import { cardUsesDomain } from "../model/resolve.ts";
import type { Card, CardType, ClassIdentity, Folder, Tier } from "../model/types.ts";

export type CardSort = "name" | "updated";

export interface LibraryFilter {
  folderId: string;
  typeIds: string[];
  domainIds: string[];
  classIds: string[];
  tierIds: string[];
  query: string;
  sort: CardSort;
}

export function sortedFolders<T extends Pick<Folder, "name">>(folders: T[]): T[] {
  return [...folders].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export function typeCounts(cards: Array<Pick<Card, "typeId">>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const card of cards) counts[card.typeId] = (counts[card.typeId] ?? 0) + 1;
  return counts;
}

export function folderCounts(cards: Array<Pick<Card, "folderId">>): { all: number; none: number; byId: Record<string, number> } {
  const byId: Record<string, number> = {};
  let none = 0;
  for (const card of cards) {
    if (card.folderId) byId[card.folderId] = (byId[card.folderId] ?? 0) + 1;
    else none += 1;
  }
  return { all: cards.length, none, byId };
}

export function cardsInFolder<T extends Pick<Card, "folderId">>(cards: T[], folderId: string): T[] {
  if (folderId === "all") return cards;
  if (folderId === "none") return cards.filter((card) => !card.folderId);
  return cards.filter((card) => card.folderId === folderId);
}

export function newCardFolder(folderId: string): string | null {
  return folderId === "all" || folderId === "none" ? null : folderId;
}

export function folderSequence(cards: Card[], classes: ClassIdentity[], folderId: string | null, cardTypes: CardType[] = [], tiers: Tier[] = []): string[] {
  return filterCards(cards, {
    folderId: folderId ?? "none",
    typeIds: [],
    domainIds: [],
    classIds: [],
    tierIds: [],
    query: "",
    sort: "name",
  }, classes, cardTypes, tiers).map((card) => card.id);
}

function bannerRank(card: Card, cardTypes: CardType[], tiers: Tier[]): number | null {
  const type = cardTypes.find((item) => item.id === card.typeId);
  if (type?.identity === "tier") {
    const level = tiers.find((item) => item.id === card.tierId)?.level;
    return typeof level === "number" && Number.isFinite(level) ? level : null;
  }
  return typeof card.bannerNumber === "number" && Number.isFinite(card.bannerNumber) ? card.bannerNumber : null;
}

function compareByBannerThenName(a: Card, b: Card, cardTypes: CardType[], tiers: Tier[]): number {
  const aBanner = bannerRank(a, cardTypes, tiers);
  const bBanner = bannerRank(b, cardTypes, tiers);
  if (aBanner !== null && bBanner !== null && aBanner !== bBanner) return aBanner - bBanner;
  if ((aBanner === null) !== (bBanner === null)) return aBanner === null ? 1 : -1;
  return a.name.localeCompare(b.name, "es");
}

export function filterCards(cards: Card[], filter: LibraryFilter, classes: ClassIdentity[], cardTypes: CardType[] = [], tiers: Tier[] = []): Card[] {
  const query = filter.query.toLocaleLowerCase("es");
  const matched = cards.filter((card) => {
    if (filter.folderId === "none") {
      if (card.folderId) return false;
    } else if (filter.folderId !== "all" && card.folderId !== filter.folderId) {
      return false;
    }
    if (filter.typeIds.length > 0 && !filter.typeIds.includes(card.typeId)) return false;
    if (filter.domainIds.length > 0 && !filter.domainIds.some((id) => cardUsesDomain(card, id, classes))) return false;
    if (filter.classIds.length > 0 && !filter.classIds.includes(card.classId ?? "")) return false;
    if (filter.tierIds.length > 0 && !filter.tierIds.includes(card.tierId ?? "")) return false;
    if (query && !card.name.toLocaleLowerCase("es").includes(query)) return false;
    return true;
  });
  matched.sort((a, b) => {
    if (filter.sort === "updated") {
      const byDate = b.updatedAt.localeCompare(a.updatedAt);
      if (byDate !== 0) return byDate;
    }
    return compareByBannerThenName(a, b, cardTypes, tiers);
  });
  return matched;
}

export function visibleSelection(selected: string[], visibleIds: string[]): string[] {
  const visible = new Set(visibleIds);
  return selected.filter((id) => visible.has(id));
}

export function cardsToMove(draggedId: string, visibleSelected: string[]): string[] {
  return visibleSelected.includes(draggedId) ? [...visibleSelected] : [draggedId];
}
