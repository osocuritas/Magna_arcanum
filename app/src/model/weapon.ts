import { SEEDED_ARMOR_TYPE_ID } from "./armor.ts";

export const SEEDED_WEAPON_TYPE_ID = "22222222-2222-4222-8222-222222222205";

export const WEAPON_TRAITS = ["fuerza", "agilidad", "destreza", "instinto", "presencia", "conocimiento"] as const;
export const WEAPON_RANGES = ["cuerpo", "muy-cerca", "cerca", "lejos", "muy-lejos"] as const;
export const WEAPON_DICE = ["d4", "d6", "d8", "d12", "d20"] as const;
export const WEAPON_DAMAGES = ["fisico", "magico"] as const;
export const WEAPON_GRIPS = ["una", "dos"] as const;

export type WeaponTrait = (typeof WEAPON_TRAITS)[number];
export type WeaponRange = (typeof WEAPON_RANGES)[number];
export type WeaponDie = (typeof WEAPON_DICE)[number];
export type WeaponDamage = (typeof WEAPON_DAMAGES)[number];
export type WeaponGrip = (typeof WEAPON_GRIPS)[number];
export type CardProfile = "none" | "weapon" | "armor";

export interface WeaponStats {
  trait: WeaponTrait;
  range: WeaponRange;
  die: WeaponDie;
  bonus: number;
  damage: WeaponDamage;
  grip: WeaponGrip;
}

export interface WeaponFace {
  trait: string;
  range: string;
  damage: string;
  grip: string;
}

export const WEAPON_TRAIT_LABEL: Record<WeaponTrait, string> = {
  fuerza: "Fuerza",
  agilidad: "Agilidad",
  destreza: "Destreza",
  instinto: "Instinto",
  presencia: "Presencia",
  conocimiento: "Conocimiento",
};

export const WEAPON_RANGE_LABEL: Record<WeaponRange, string> = {
  cuerpo: "Cuerpo a cuerpo",
  "muy-cerca": "Muy cerca",
  cerca: "Cerca",
  lejos: "Lejos",
  "muy-lejos": "Muy lejos",
};

export const WEAPON_DAMAGE_LABEL: Record<WeaponDamage, string> = {
  fisico: "Físico",
  magico: "Mágico",
};

export const WEAPON_GRIP_LABEL: Record<WeaponGrip, string> = {
  una: "Una mano",
  dos: "Dos manos",
};

export function defaultWeaponStats(): WeaponStats {
  return {
    trait: "agilidad",
    range: "cuerpo",
    die: "d8",
    bonus: 0,
    damage: "fisico",
    grip: "una",
  };
}

export function cardProfile(raw: { id?: string; name?: string; profile?: unknown }): CardProfile {
  if (raw.profile === "weapon" || raw.profile === "armor" || raw.profile === "none") return raw.profile;
  if (raw.id === SEEDED_WEAPON_TYPE_ID) return "weapon";
  if (raw.id === SEEDED_ARMOR_TYPE_ID) return "armor";
  if (typeof raw.name === "string") {
    const name = raw.name.trim().toLocaleLowerCase("es");
    if (name === "arma") return "weapon";
    if (name === "armadura") return "armor";
  }
  return "none";
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

export function normalizeWeapon(value: unknown): WeaponStats | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const bonus = Math.round(Number(raw.bonus));
  const base = defaultWeaponStats();
  return {
    trait: oneOf(raw.trait, WEAPON_TRAITS, base.trait),
    range: oneOf(raw.range, WEAPON_RANGES, base.range),
    die: oneOf(raw.die, WEAPON_DICE, base.die),
    bonus: Number.isFinite(bonus) ? bonus : 0,
    damage: oneOf(raw.damage, WEAPON_DAMAGES, base.damage),
    grip: oneOf(raw.grip, WEAPON_GRIPS, base.grip),
  };
}

export function formatWeaponDamage(stats: Pick<WeaponStats, "die" | "bonus" | "damage">): string {
  const kind = stats.damage === "magico" ? "mágico" : "físico";
  if (stats.bonus === 0) return `${stats.die} ${kind}`;
  if (stats.bonus > 0) return `${stats.die} + ${stats.bonus} ${kind}`;
  return `${stats.die} − ${Math.abs(stats.bonus)} ${kind}`;
}

export function weaponFace(stats: WeaponStats): WeaponFace {
  return {
    trait: WEAPON_TRAIT_LABEL[stats.trait],
    range: WEAPON_RANGE_LABEL[stats.range],
    damage: formatWeaponDamage(stats),
    grip: WEAPON_GRIP_LABEL[stats.grip],
  };
}
