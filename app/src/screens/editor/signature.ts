import type { Card } from "../../model/types.ts";

export function cardSignature(card: Card, image: string | null): string {
  const { updatedAt: _updatedAt, ...rest } = card;
  return JSON.stringify({ rest, image });
}
