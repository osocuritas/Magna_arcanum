import type { Card, CardType, ClassIdentity, Domain, LibrarySnapshot, Separator, Tier } from "../../model/types.ts";
import { defaultArmorStats } from "../../model/armor.ts";
import { defaultWeaponStats } from "../../model/weapon.ts";

function swap<T extends { id: string }>(items: T[], draft?: T): T[] {
  if (!draft) return items;
  return items.some((item) => item.id === draft.id) ? items.map((item) => (item.id === draft.id ? draft : item)) : [...items, draft];
}

export function withDrafts(
  snapshot: LibrarySnapshot,
  drafts: { type?: CardType; separator?: Separator; domain?: Domain; classIdentity?: ClassIdentity; tier?: Tier },
): LibrarySnapshot {
  return {
    ...snapshot,
    cardTypes: swap(snapshot.cardTypes, drafts.type),
    separators: swap(snapshot.separators, drafts.separator),
    domains: swap(snapshot.domains, drafts.domain),
    classes: swap(snapshot.classes, drafts.classIdentity),
    tiers: swap(snapshot.tiers, drafts.tier),
  };
}

export function exampleCard(snapshot: LibrarySnapshot, type: CardType, name = "Ejemplo"): Card {
  const sample = snapshot.cards.find((card) => card.typeId === type.id);
  if (sample) return sample;
  return {
    id: "preview",
    name: type.identity === "none" ? type.name || name : name,
    folderId: null,
    typeId: type.id,
    domainId: type.identity === "domain" ? snapshot.domains[0]?.id ?? null : null,
    classId: type.identity === "class" ? snapshot.classes[0]?.id ?? null : null,
    tierId: type.identity === "tier" ? snapshot.tiers[0]?.id ?? null : null,
    bannerNumber: 2,
    stressCost: 1,
    separatorTop: 430,
    bodyFontSize: snapshot.settings.bodyDefaultPx,
    secondText: "Linaje",
    usageMarks: 3,
    weapon: type.profile === "weapon" ? defaultWeaponStats() : null,
    armor: type.profile === "armor" ? defaultArmorStats() : null,
    image: { file: null, scale: 1, offsetX: 0, offsetY: 0 },
    blocks: [{ type: "feature", title: "Ejemplo", body: [{ text: "Así se lee el texto con este ajuste.", bold: false, italic: false }] }],
    updatedAt: "",
  };
}
