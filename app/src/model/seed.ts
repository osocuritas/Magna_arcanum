import { SEEDED_ARMOR_TYPE_ID } from "./armor.ts";
import { DEFAULT_HEADER_TOP, frameHeight } from "./geometry.ts";
import { plainTextBox } from "./defaults.ts";
import type { CardProfile, CardType, Separator } from "./types.ts";
import { SEEDED_WEAPON_TYPE_ID } from "./weapon.ts";

export const EQUIPMENT_SEED = "equipment";
export const ARMOR_SEED = "equipment-armor";

export const SEED_IDS = {
  sepAncestry: "11111111-1111-4111-8111-111111111101",
  sepCommunity: "11111111-1111-4111-8111-111111111102",
  sepDomain: "11111111-1111-4111-8111-111111111103",
  sepClass: "11111111-1111-4111-8111-111111111104",
  sepEquipment: "11111111-1111-4111-8111-111111111105",
  typeAncestry: "22222222-2222-4222-8222-222222222201",
  typeCommunity: "22222222-2222-4222-8222-222222222202",
  typeDomain: "22222222-2222-4222-8222-222222222203",
  typeClass: "22222222-2222-4222-8222-222222222204",
  typeWeapon: SEEDED_WEAPON_TYPE_ID,
  typeArmor: SEEDED_ARMOR_TYPE_ID,
  typeItem: "22222222-2222-4222-8222-222222222207",
  typeConsumable: "22222222-2222-4222-8222-222222222208",
} as const;

const SHAPE_BOX = {
  ancestry: { w: 744, h: 133 },
  community: { w: 742, h: 171 },
  domain: { w: 742, h: 57 },
  class: { w: 742, h: 56 },
} as const;

function separator(
  partial: Omit<Separator, "clip" | "textMode" | "fixedText" | "textColor" | "secondText"> &
    Partial<Pick<Separator, "textMode" | "fixedText">>,
): Separator {
  return {
    clip: 0.5,
    textMode: "input",
    fixedText: "",
    textColor: "#1a1a1a",
    secondText: null,
    ...partial,
  };
}

const EQUIPMENT_LOGO: Record<string, string> = {
  Arma: "item_arma.svg",
  Armadura: "item_armadura.svg",
  Objeto: "item_objeto.svg",
  Consumible: "item_consumible.svg",
};

function cardType(
  partial: Omit<CardType, "noImage" | "headerTop" | "usageMarks" | "logoFile" | "profile"> &
    Partial<Pick<CardType, "noImage" | "headerTop" | "usageMarks" | "logoFile" | "profile">>,
): CardType {
  return {
    noImage: false,
    headerTop: DEFAULT_HEADER_TOP,
    usageMarks: false,
    logoFile: null,
    profile: "none",
    ...partial,
  };
}

function equipmentSeparator(): Separator {
  return separator({
    id: SEED_IDS.sepEquipment,
    name: "Equipo",
    shapeFile: "1 separador domain.svg",
    plateFile: "1 espacio domain_texto.svg",
    textMode: "fixed",
    textBox: { x: 240, y: 10, w: 273, h: 38 },
  });
}

function equipmentType(id: string, name: string, usageMarks: boolean, profile: CardProfile): CardType {
  return cardType({
    id,
    name,
    separatorId: SEED_IDS.sepEquipment,
    identity: "tier",
    logoFile: EQUIPMENT_LOGO[name] ?? null,
    showFlag: true,
    showCost: false,
    textMode: "fixed",
    fixedText: name,
    noImage: true,
    usageMarks,
    profile,
  });
}

export function seedEquipment(): { separators: Separator[]; types: CardType[] } {
  return {
    separators: [equipmentSeparator()],
    types: [
      equipmentType(SEED_IDS.typeWeapon, "Arma", false, "weapon"),
      equipmentType(SEED_IDS.typeArmor, "Armadura", true, "armor"),
      equipmentType(SEED_IDS.typeItem, "Objeto", false, "none"),
      equipmentType(SEED_IDS.typeConsumable, "Consumible", true, "none"),
    ],
  };
}

export function seedSeparators(): Separator[] {
  const ancestryHeight = frameHeight(SHAPE_BOX.ancestry.w, SHAPE_BOX.ancestry.h);
  const communityHeight = frameHeight(SHAPE_BOX.community.w, SHAPE_BOX.community.h);
  return [
    separator({
      id: SEED_IDS.sepAncestry,
      name: "Ancestro",
      shapeFile: "1 separador ancestry.svg",
      plateFile: null,
      textBox: plainTextBox(ancestryHeight),
    }),
    separator({
      id: SEED_IDS.sepCommunity,
      name: "Comunidad",
      shapeFile: "1 separador community.svg",
      plateFile: null,
      textBox: plainTextBox(communityHeight),
    }),
    separator({
      id: SEED_IDS.sepDomain,
      name: "Dominio",
      shapeFile: "1 separador domain.svg",
      plateFile: "1 espacio domain_texto.svg",
      textBox: { x: 240, y: 10, w: 273, h: 38 },
    }),
    separator({
      id: SEED_IDS.sepClass,
      name: "Clase",
      shapeFile: "1 separador class.svg",
      plateFile: "1 espacio class_texto.svg",
      textBox: { x: 235, y: 9, w: 263, h: 37 },
    }),
    equipmentSeparator(),
  ];
}

export function seedTypes(): CardType[] {
  return [
    cardType({
      id: SEED_IDS.typeAncestry,
      name: "Ancestro",
      separatorId: SEED_IDS.sepAncestry,
      identity: "none",
      showFlag: false,
      showCost: false,
      textMode: "inherit",
      fixedText: "",
    }),
    cardType({
      id: SEED_IDS.typeCommunity,
      name: "Comunidad",
      separatorId: SEED_IDS.sepCommunity,
      identity: "none",
      showFlag: false,
      showCost: false,
      textMode: "inherit",
      fixedText: "",
    }),
    cardType({
      id: SEED_IDS.typeDomain,
      name: "Dominio",
      separatorId: SEED_IDS.sepDomain,
      identity: "domain",
      showFlag: true,
      showCost: true,
      textMode: "inherit",
      fixedText: "",
    }),
    cardType({
      id: SEED_IDS.typeClass,
      name: "Clase",
      separatorId: SEED_IDS.sepClass,
      identity: "class",
      showFlag: true,
      showCost: false,
      textMode: "inherit",
      fixedText: "",
    }),
    ...seedEquipment().types,
  ];
}
