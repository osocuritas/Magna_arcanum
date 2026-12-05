import { SEPARATOR_SHAPES } from "../pieces/catalog.ts";
import type { IconName } from "./iconData.ts";

const BY_SHAPE: Record<string, IconName> = {
  [SEPARATOR_SHAPES[0]]: "ancestry",
  [SEPARATOR_SHAPES[1]]: "community",
  [SEPARATOR_SHAPES[2]]: "domain",
  [SEPARATOR_SHAPES[3]]: "classType",
};

export function iconForShape(shapeFile: string | null | undefined): IconName {
  if (shapeFile && BY_SHAPE[shapeFile]) return BY_SHAPE[shapeFile];
  return "templates";
}

const SHAPE_LABELS: Record<string, string> = {
  [SEPARATOR_SHAPES[0]]: "Ancestro",
  [SEPARATOR_SHAPES[1]]: "Comunidad",
  [SEPARATOR_SHAPES[2]]: "Dominio",
  [SEPARATOR_SHAPES[3]]: "Clase",
};

export function shapeLabel(file: string): string {
  return SHAPE_LABELS[file] ?? file.replace(/\.svg$/i, "");
}

const LOGO_NAMES: Record<string, string> = {
  domain_arcana: "Arcano",
  domain_blade: "Filos",
  domain_bone: "Marcial",
  domain_codex: "Códice",
  domain_dread: "Miedo",
  domain_grace: "Encanto",
  domain_midnight: "Sombras",
  domain_sage: "Naturaleza",
  domain_splendor: "Esplendor",
  domain_valor: "Valor",
  tier_arma: "Arma",
  tier_armadura: "Armadura",
  tier_objeto: "Objeto",
  tier_consumible: "Consumible",
  item_arma: "Arma",
  item_armadura: "Armadura",
  item_objeto: "Objeto",
  item_consumible: "Consumible",
};

export function logoLabel(file: string): string {
  const stem = file.replace(/\.svg$/i, "");
  if (LOGO_NAMES[stem]) return LOGO_NAMES[stem];
  const plain = stem.replace(/^domain_/i, "").replace(/[-_]+/g, " ");
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}
