export const SEEDED_ARMOR_TYPE_ID = "22222222-2222-4222-8222-222222222206";

export interface ArmorStats {
  minor: number;
  major: number;
}

export interface ArmorFace {
  minor: number;
  major: number;
}

export function defaultArmorStats(): ArmorStats {
  return { minor: 6, major: 12 };
}

function whole(value: unknown): number | null {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? number : null;
}

export function normalizeArmor(value: unknown): ArmorStats | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const minorRaw = whole(raw.minor);
  const majorRaw = whole(raw.major);
  if (minorRaw === null || majorRaw === null) return null;
  const minor = Math.max(0, minorRaw);
  const major = Math.max(0, majorRaw);
  return { minor, major: major > minor ? major : minor + 1 };
}

export function formatArmorLimits(stats: Pick<ArmorStats, "minor" | "major">): string {
  return `1 herida | ${stats.minor} | 2 heridas | ${stats.major} | 3 heridas`;
}

export function armorFace(stats: ArmorStats): ArmorFace {
  return { minor: stats.minor, major: stats.major };
}
