import { cardUsesDomain } from "./resolve.ts";
import type { Card, CardType, ClassIdentity } from "./types.ts";

export function countDomainUsage(cards: Card[], classes: ClassIdentity[], domainId: string): number {
  return cards.filter((card) => cardUsesDomain(card, domainId, classes)).length;
}

export function countClassUsage(cards: Card[], classId: string): number {
  return cards.filter((card) => card.classId === classId).length;
}

export function countTierUsage(cards: Card[], tierId: string): number {
  return cards.filter((card) => card.tierId === tierId).length;
}

export function countTypeUsage(cards: Card[], typeId: string): number {
  return cards.filter((card) => card.typeId === typeId).length;
}

export function countSeparatorUsage(cards: Card[], types: CardType[], separatorId: string): number {
  const ids = new Set(types.filter((type) => type.separatorId === separatorId).map((type) => type.id));
  return cards.filter((card) => ids.has(card.typeId)).length;
}

export function otherTypesUsingSeparator(types: CardType[], separatorId: string, typeId: string): CardType[] {
  return types.filter((type) => type.separatorId === separatorId && type.id !== typeId);
}

export function usageLabel(count: number): string {
  if (count === 0) return "Ninguna carta lo usa";
  if (count === 1) return "Se usa en 1 carta";
  return `Se usa en ${count} cartas`;
}
