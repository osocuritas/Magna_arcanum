import { DEFAULT_HEADER_TOP, GOLD, HEADER_TOP_MAX, USAGE_MARKS, clamp } from "./geometry.ts";
import type { Card, CardBlock, CardType, Layout, Separator, SeparatorLine, Settings, TextBox, TextRun, Tier } from "./types.ts";
import { normalizeArmor } from "./armor.ts";
import { cardProfile, normalizeWeapon } from "./weapon.ts";

export const EMPTY_RUN: TextRun = { text: "", bold: false, italic: false };

export function defaultSettings(): Settings {
  return {
    borderPx: 3,
    darken: 0.2,
    gold: GOLD,
    fontFamilyId: "source-sans-3",
    bodyDefaultPx: 26,
  };
}

export function defaultLayout(): Layout {
  return {
    logo1: { x: 75, y: 30, w: 72, h: 72 },
    logo2: { x: 75, y: 118, w: 72, h: 72 },
    textPadding: { left: 40, right: 40, top: 16, bottom: 40 },
    titleMaxPx: 28,
    bodyDefaultPx: 26,
    costNumberPx: 32,
  };
}

export function plainTextBox(height: number): TextBox {
  return { x: 171, y: height / 2 - 22, w: 400, h: 44 };
}

export function secondTextBox(primary: TextBox, height: number): TextBox {
  const h = Math.min(32, Math.max(24, primary.h));
  const below = primary.y + primary.h;
  const y = below + h <= height + 0.5 ? below : Math.max(0, primary.y - h);
  return { x: primary.x, y, w: primary.w, h };
}

export function normalizeSeparator(item: Separator): Separator {
  const line = item.secondText;
  if (!line?.box) return { ...item, secondText: null };
  const normalized: SeparatorLine = {
    mode: line.mode === "fixed" ? "fixed" : "input",
    fixedText: line.fixedText ?? "",
    box: {
      x: Number(line.box.x) || 0,
      y: Number(line.box.y) || 0,
      w: Number(line.box.w) || 0,
      h: Number(line.box.h) || 0,
    },
  };
  return { ...item, secondText: normalized };
}

const TIER_LOGO_RENAMES: Record<string, string> = {
  "tier_arma.svg": "item_arma.svg",
  "tier_armadura.svg": "item_armadura.svg",
  "tier_objeto.svg": "item_objeto.svg",
  "tier_consumible.svg": "item_consumible.svg",
};

export function normalizeType(type: CardType): CardType {
  const raw = type as CardType & { noImage?: boolean; headerTop?: number; usageMarks?: boolean; logoFile?: string | null; profile?: unknown };
  const header = Number(raw.headerTop);
  const logo = typeof raw.logoFile === "string" && raw.logoFile ? raw.logoFile : null;
  return {
    ...type,
    logoFile: logo ? TIER_LOGO_RENAMES[logo] ?? logo : null,
    noImage: raw.noImage === true,
    headerTop: Number.isFinite(header) ? clamp(Math.round(header), 0, HEADER_TOP_MAX) : DEFAULT_HEADER_TOP,
    usageMarks: raw.usageMarks === true,
    profile: cardProfile(raw),
  };
}

export function normalizeTier(item: Tier): Tier {
  const raw = item as Tier & { level?: unknown };
  const level = Math.round(Number(raw.level));
  return {
    id: item.id,
    name: item.name,
    color: item.color,
    ink: item.ink === "black" ? "black" : "white",
    level: Number.isFinite(level) ? clamp(level, 1, 5) : 1,
  };
}

export function normalizeCard(card: Card): Card {
  const raw = card as Card & { usageMarks?: number; tierId?: string | null; weapon?: unknown; armor?: unknown };
  const marks = Math.round(Number(raw.usageMarks));
  return {
    ...card,
    secondText: card.secondText ?? "",
    tierId: raw.tierId ?? null,
    usageMarks: Number.isFinite(marks) ? clamp(marks, 0, USAGE_MARKS.max) : 0,
    weapon: normalizeWeapon(raw.weapon),
    armor: normalizeArmor(raw.armor),
  };
}

export function emptyBlocks(): CardBlock[] {
  return [{ type: "feature", title: "", body: [{ ...EMPTY_RUN }] }];
}

export function touchCard(card: Card): Card {
  return { ...card, updatedAt: new Date().toISOString() };
}
