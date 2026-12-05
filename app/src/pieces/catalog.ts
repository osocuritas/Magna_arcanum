export const TIER_LOGOS = [
  "item_arma.svg",
  "item_armadura.svg",
  "item_objeto.svg",
  "item_consumible.svg",
] as const;

export const BUILTIN_LOGOS = [
  "domain_arcana.svg",
  "domain_blade.svg",
  "domain_bone.svg",
  "domain_codex.svg",
  "domain_dread.svg",
  "domain_grace.svg",
  "domain_midnight.svg",
  "domain_sage.svg",
  "domain_splendor.svg",
  "domain_valor.svg",
] as const;

export const SEPARATOR_SHAPES = [
  "1 separador ancestry.svg",
  "1 separador community.svg",
  "1 separador domain.svg",
  "1 separador class.svg",
] as const;

/** Capa blanca, ya a la escala del separador, que tapa la imagen en los huecos de la silueta. */
const SEPARATOR_BACKING: Partial<Record<(typeof SEPARATOR_SHAPES)[number], string>> = {
  "1 separador ancestry.svg": "1 separador ancestry_blanco.svg",
  "1 separador community.svg": "1 separador community_blanco.svg",
};

export function separatorBacking(shapeFile: string): string | null {
  return SEPARATOR_BACKING[shapeFile as (typeof SEPARATOR_SHAPES)[number]] ?? null;
}

export const PLATE_FILES = ["1 espacio domain_texto.svg", "1 espacio class_texto.svg"] as const;

export const FLAG_FILES = ["2 bandera 3.svg", "2 bandera 2.svg", "2 bandera 1.svg"] as const;

export const STRESS_FILE = "stress.svg";

export const PIECE_FILES = [
  "0 base.svg",
  "0 borde.svg",
  "3 circulo coste.svg",
  STRESS_FILE,
  ...SEPARATOR_SHAPES,
  ...Object.values(SEPARATOR_BACKING),
  ...PLATE_FILES,
  ...FLAG_FILES,
  ...BUILTIN_LOGOS,
  ...TIER_LOGOS,
];

export function pieceUrl(file: string): string {
  const base = import.meta.env.BASE_URL;
  return `${base}pieces/${encodeURIComponent(file)}`;
}
