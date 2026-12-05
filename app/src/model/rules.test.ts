import { describe, expect, it } from "vitest";
import { darken } from "./color.ts";
import { defaultSettings, normalizeCard, normalizeType } from "./defaults.ts";
import { cardRectMm, clipLine, cropMarkSegments, defaultSeparatorTop, PDF, uniqueExportName } from "./geometry.ts";
import { cardUsesDomain, resolveCard } from "./resolve.ts";
import { seedSeparators, seedTypes } from "./seed.ts";
import type { Card, CardType, ClassIdentity, Domain, Tier } from "./types.ts";
import { SEEDED_ARMOR_TYPE_ID, defaultArmorStats, formatArmorLimits, normalizeArmor } from "./armor.ts";
import { SEEDED_WEAPON_TYPE_ID, defaultWeaponStats, formatWeaponDamage, normalizeWeapon } from "./weapon.ts";

const domain: Domain = {
  id: "dom-blade",
  name: "Blade",
  color: "#ff0000",
  logoFile: "domain_blade.svg",
  ink: "white",
};

const other: Domain = {
  id: "dom-bone",
  name: "Bone",
  color: "#00ff00",
  logoFile: "domain_bone.svg",
  ink: "black",
};

const fighter: ClassIdentity = {
  id: "class-fighter",
  name: "Guerrero",
  primaryDomainId: domain.id,
  secondaryDomainId: other.id,
};

function card(partial: Partial<Card>): Card {
  return {
    id: "card-1",
    name: "Golpe",
    folderId: null,
    typeId: "missing",
    domainId: null,
    classId: null,
    tierId: null,
    bannerNumber: 2,
    stressCost: 1,
    separatorTop: 400,
    bodyFontSize: 26,
    secondText: "",
    usageMarks: 0,
    weapon: null,
    armor: null,
    image: { file: null, scale: 1, offsetX: 0, offsetY: 0 },
    blocks: [],
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("color y geometría", () => {
  it("oscurece mezclando hacia negro", () => {
    expect(darken("#ffffff", 0.2)).toBe("#cccccc");
    expect(darken("#ff0000", 0.5)).toBe("#800000");
  });

  it("coloca la línea de recorte en la mitad del lienzo", () => {
    const height = 100;
    const top = defaultSeparatorTop(0.5, height);
    expect(clipLine(top, 0.5, height)).toBeCloseTo(1039 / 2);
  });

  it("repartee nueve cartas en A4 con margen", () => {
    const first = cardRectMm(0);
    const last = cardRectMm(8);
    expect(first).toEqual({ x: 10.5, y: 16.5, w: 63, h: 88 });
    expect(last.x + last.w).toBeCloseTo(PDF.marginX + 3 * 63);
    expect(last.y + last.h).toBeCloseTo(PDF.marginY + 3 * 88);
    const marks = cropMarkSegments();
    expect(marks).toHaveLength(16);
    for (const mark of marks) {
      const onCardX = mark.x1 > PDF.marginX && mark.x1 < PDF.marginX + 189;
      const onCardY = mark.y1 > PDF.marginY && mark.y1 < PDF.marginY + 264;
      expect(onCardX && onCardY).toBe(false);
    }
  });

  it("desambigua nombres de archivo", () => {
    const used = new Set<string>();
    expect(uniqueExportName("Hoja", "abcdef123456", used)).toBe("Hoja");
    expect(uniqueExportName("Hoja", "abcdef123456", used)).toBe("Hoja-abcdef12");
    expect(uniqueExportName('a/b:c', "abcdef123456", used)).toBe("abc");
  });
});

describe("resolución de carta", () => {
  const separators = seedSeparators();
  const cardTypes = seedTypes();
  const settings = defaultSettings();

  it("resuelve un dominio con número arriba y logo abajo", () => {
    const resolved = resolveCard(
      card({ typeId: cardTypes[2].id, domainId: domain.id, name: "Corte" }),
      { domains: [domain], classes: [], tiers: [], separators, cardTypes, settings },
    );
    expect(resolved.primary).toBe("#ff0000");
    expect(resolved.secondary).toBe(darken("#ff0000", 0.2));
    expect(resolved.bottomLogo).toBe("domain_blade.svg");
    expect(resolved.topLogo).toBeNull();
    expect(resolved.bannerNumber).toBe(2);
    expect(resolved.showCost).toBe(true);
    expect(resolved.plateText).toBe("Blade");
    expect(resolved.warnings).toEqual([]);
  });

  it("resuelve una clase con el orden primario y secundario", () => {
    const resolved = resolveCard(
      card({ typeId: cardTypes[3].id, classId: fighter.id }),
      { domains: [domain, other], classes: [fighter], tiers: [], separators, cardTypes, settings },
    );
    expect(resolved.primary).toBe("#ff0000");
    expect(resolved.secondary).toBe("#00ff00");
    expect(resolved.topLogo).toBe("domain_blade.svg");
    expect(resolved.bottomLogo).toBe("domain_bone.svg");
    expect(resolved.textColor).toBe("#ffffff");
    expect(resolved.bannerNumber).toBeNull();
    expect(resolved.showCost).toBe(false);
    expect(resolved.plateText).toBe("Guerrero");
  });

  it("resuelve un tier con el color oscurecido, el logo de la plantilla y el nivel", () => {
    const tier: Tier = { id: "tier-comun", name: "Común", color: "#0000ff", ink: "black", level: 3 };
    const tierType = { ...cardTypes[2], id: "type-tier", identity: "tier" as const, showFlag: false, logoFile: "item_arma.svg" };
    const resolved = resolveCard(
      card({ typeId: tierType.id, tierId: tier.id, name: "Espada", bannerNumber: 2 }),
      { domains: [], classes: [], tiers: [tier], separators, cardTypes: [...cardTypes, tierType], settings },
    );
    expect(resolved.primary).toBe("#0000ff");
    expect(resolved.secondary).toBe(darken("#0000ff", 0.2));
    expect(resolved.bottomLogo).toBe("item_arma.svg");
    expect(resolved.topLogo).toBeNull();
    expect(resolved.showFlag).toBe(true);
    expect(resolved.bannerNumber).toBe(3);
    expect(resolved.plateText).toBe("Común");
    expect(resolved.textColor).toBe("#111111");
    expect(resolved.warnings).toEqual([]);

    const missing = resolveCard(
      card({ typeId: tierType.id }),
      { domains: [], classes: [], tiers: [], separators, cardTypes: [...cardTypes, tierType], settings },
    );
    expect(missing.warnings).toContain("Falta el tier.");

    const bare = { ...tierType, logoFile: null };
    const withoutLogo = resolveCard(
      card({ typeId: bare.id, tierId: tier.id }),
      { domains: [], classes: [], tiers: [tier], separators, cardTypes: [...cardTypes, bare], settings },
    );
    expect(withoutLogo.warnings).toContain("Falta el logotipo del tipo.");
    expect(withoutLogo.bottomLogo).toBeNull();
  });

  it("muestra bandera y coste aunque la plantilla no tenga identidad", () => {
    const plain = { ...cardTypes[0], showFlag: true, showCost: true };
    const resolved = resolveCard(card({ typeId: plain.id, bannerNumber: 3, stressCost: 2 }), {
      domains: [],
      classes: [], tiers: [],
      separators,
      cardTypes: cardTypes.map((item) => (item.id === plain.id ? plain : item)),
      settings,
    });
    expect(resolved.showFlag).toBe(true);
    expect(resolved.showCost).toBe(true);
    expect(resolved.bannerNumber).toBe(3);
    expect(resolved.stressCost).toBe(2);
    expect(resolved.primary).toBeNull();
    expect(resolved.topLogo).toBeNull();
    expect(resolved.bottomLogo).toBeNull();
  });

  it("deja ancestro sin bandera y avisa si falta una referencia", () => {
    const ancestry = resolveCard(card({ typeId: cardTypes[0].id, name: "Elfo" }), {
      domains: [],
      classes: [], tiers: [],
      separators,
      cardTypes,
      settings,
    });
    expect(ancestry.showFlag).toBe(false);
    expect(ancestry.showCost).toBe(false);
    expect(ancestry.textColor).toBe("#1a1a1a");

    const broken = resolveCard(card({ typeId: "no-existe" }), {
      domains: [],
      classes: [], tiers: [],
      separators,
      cardTypes,
      settings,
    });
    expect(broken.warnings[0]).toContain("tipo");
  });

  it("resuelve el segundo texto fijo o escrito en la carta", () => {
    const line = { mode: "input" as const, fixedText: "Linaje", box: { x: 1, y: 2, w: 3, h: 4 } };
    const withInput = separators.map((item, index) => (index === 0 ? { ...item, secondText: line } : item));
    const written = resolveCard(card({ typeId: cardTypes[0].id, secondText: "del bosque" }), {
      domains: [],
      classes: [], tiers: [],
      separators: withInput,
      cardTypes,
      settings,
    });
    expect(written.secondPlateText).toBe("del bosque");

    const withFixed = separators.map((item, index) => (index === 0 ? { ...item, secondText: { ...line, mode: "fixed" as const } } : item));
    const fixed = resolveCard(card({ typeId: cardTypes[0].id, secondText: "del bosque" }), {
      domains: [],
      classes: [], tiers: [],
      separators: withFixed,
      cardTypes,
      settings,
    });
    expect(fixed.secondPlateText).toBe("Linaje");
    expect(resolveCard(card({ typeId: cardTypes[0].id }), { domains: [], classes: [], tiers: [], separators, cardTypes, settings }).secondPlateText).toBe("");
  });

  it("coloca el separador arriba cuando la plantilla no lleva imagen", () => {
    const plain = cardTypes[0];
    const header = { ...plain, noImage: true, headerTop: 900 };
    const resolved = resolveCard(card({ typeId: plain.id, separatorTop: 500 }), {
      domains: [],
      classes: [], tiers: [],
      separators,
      cardTypes: cardTypes.map((item) => (item.id === plain.id ? header : item)),
      settings,
    });
    expect(resolved.noImage).toBe(true);
    expect(resolved.separatorTop).toBe(200);
    expect(resolved.showUsageMarks).toBe(false);
    expect(resolved.usageMarks).toBe(0);
  });

  it("limita los marcadores de usos al tipo que los enseña", () => {
    const marked = { ...cardTypes[0], usageMarks: true };
    const types = cardTypes.map((item) => (item.id === marked.id ? marked : item));
    const library = { domains: [], classes: [], tiers: [], separators, cardTypes: types, settings };
    expect(resolveCard(card({ typeId: marked.id, usageMarks: 9 }), library).usageMarks).toBe(9);
    expect(resolveCard(card({ typeId: marked.id, usageMarks: 14 }), library).usageMarks).toBe(10);
    expect(resolveCard(card({ typeId: marked.id, usageMarks: 0 }), library).usageMarks).toBe(0);
    expect(resolveCard(card({ typeId: marked.id, usageMarks: -2 }), library).usageMarks).toBe(0);
    const off = resolveCard(card({ typeId: cardTypes[1].id, usageMarks: 4 }), {
      domains: [],
      classes: [], tiers: [],
      separators,
      cardTypes,
      settings,
    });
    expect(off.usageMarks).toBe(0);
    expect(off.showUsageMarks).toBe(false);
  });

  it("siembra el equipo sin imagen y marca usos en consumible y armadura", () => {
    const equipment = seedTypes().filter((type) => ["Arma", "Armadura", "Objeto", "Consumible"].includes(type.name));
    expect(equipment).toHaveLength(4);
    for (const type of equipment) {
      expect(type.noImage).toBe(true);
      expect(type.identity).toBe("tier");
      expect(type.showFlag).toBe(true);
      expect(type.logoFile).toBe(`item_${type.name === "Arma" ? "arma" : type.name === "Armadura" ? "armadura" : type.name === "Objeto" ? "objeto" : "consumible"}.svg`);
      expect(type.textMode).toBe("fixed");
      expect(type.fixedText).toBe(type.name);
      expect(type.headerTop).toBe(40);
    }
    expect(equipment.filter((type) => type.usageMarks).map((type) => type.name).sort()).toEqual(["Armadura", "Consumible"]);
    expect(equipment.find((type) => type.name === "Arma")?.profile).toBe("weapon");
    expect(equipment.find((type) => type.name === "Armadura")?.profile).toBe("armor");
    expect(equipment.filter((type) => type.name !== "Arma" && type.name !== "Armadura").every((type) => type.profile === "none")).toBe(true);
    const separatorIds = new Set(equipment.map((type) => type.separatorId));
    expect(separatorIds).toEqual(new Set([separators.find((item) => item.name === "Equipo")?.id]));
    const separator = separators.find((item) => item.name === "Equipo");
    expect(separator?.shapeFile).toBe("1 separador domain.svg");
    expect(separator?.plateFile).toBe("1 espacio domain_texto.svg");
    expect(separator?.textMode).toBe("fixed");
  });

  it("pinta la ficha de un arma y la oculta en los demás tipos", () => {
    const weaponType = cardTypes.find((type) => type.name === "Arma");
    const armorType = cardTypes.find((type) => type.name === "Armadura");
    const library = { domains: [], classes: [], tiers: [], separators, cardTypes, settings };
    const written = resolveCard(card({
      typeId: weaponType?.id,
      weapon: { ...defaultWeaponStats(), die: "d8", bonus: 6, damage: "fisico" },
    }), library);
    expect(written.weapon).toEqual({
      trait: "Agilidad",
      range: "Cuerpo a cuerpo",
      damage: "d8 + 6 físico",
      grip: "Una mano",
    });
    expect(resolveCard(card({
      typeId: weaponType?.id,
      weapon: { ...defaultWeaponStats(), bonus: -2 },
    }), library).weapon?.damage).toBe("d8 − 2 físico");
    expect(resolveCard(card({
      typeId: weaponType?.id,
      weapon: { ...defaultWeaponStats(), die: "d20", bonus: 0, damage: "magico" },
    }), library).weapon?.damage).toBe("d20 mágico");
    expect(resolveCard(card({ typeId: weaponType?.id, weapon: null }), library).weapon?.damage).toBe("d8 físico");
    expect(resolveCard(card({ typeId: armorType?.id, weapon: defaultWeaponStats() }), library).weapon).toBeNull();
    expect(formatWeaponDamage({ die: "d6", bonus: 1, damage: "fisico" })).toBe("d6 + 1 físico");
  });

  it("pinta los límites de una armadura y los oculta en los demás tipos", () => {
    const armorType = cardTypes.find((type) => type.name === "Armadura");
    const weaponType = cardTypes.find((type) => type.name === "Arma");
    const library = { domains: [], classes: [], tiers: [], separators, cardTypes, settings };
    const written = resolveCard(card({
      typeId: armorType?.id,
      armor: { minor: 8, major: 14 },
      usageMarks: 3,
    }), library);
    expect(written.armor).toEqual({ minor: 8, major: 14 });
    expect(written.weapon).toBeNull();
    expect(written.showUsageMarks).toBe(true);
    expect(written.usageMarks).toBe(3);
    expect(resolveCard(card({
      typeId: armorType?.id,
      armor: { minor: 10, major: 4 },
    }), library).armor).toEqual({ minor: 10, major: 11 });
    expect(resolveCard(card({ typeId: armorType?.id, armor: null }), library).armor).toEqual(defaultArmorStats());
    expect(resolveCard(card({
      typeId: weaponType?.id,
      armor: { minor: 8, major: 14 },
    }), library).armor).toBeNull();
    expect(formatArmorLimits({ minor: 6, major: 12 })).toBe("1 herida | 6 | 2 heridas | 12 | 3 heridas");
  });

  it("normaliza un tipo de arma antiguo y descarta valores desconocidos", () => {
    const seeded = cardTypes.find((type) => type.id === SEEDED_WEAPON_TYPE_ID);
    if (!seeded) throw new Error("Falta la Arma sembrada");
    const { profile: _profile, ...bare } = seeded;
    expect(normalizeType(bare as CardType).profile).toBe("weapon");
    expect(normalizeType({ ...bare, id: "propia", name: "Arma" } as CardType).profile).toBe("weapon");
    expect(normalizeType({ ...bare, id: "otra", name: "Espadas" } as CardType).profile).toBe("none");
    expect(normalizeType({ ...bare, id: "propia", name: "Arma", profile: "none" }).profile).toBe("none");
    const seededArmor = cardTypes.find((type) => type.id === SEEDED_ARMOR_TYPE_ID);
    if (!seededArmor) throw new Error("Falta la Armadura sembrada");
    const { profile: _armorProfile, ...bareArmor } = seededArmor;
    expect(normalizeType(bareArmor as CardType).profile).toBe("armor");
    expect(normalizeType({ ...bareArmor, id: "propia", name: "Armadura" } as CardType).profile).toBe("armor");
    expect(normalizeType({ ...bareArmor, id: "propia", name: "Armadura", profile: "none" }).profile).toBe("none");
    expect(normalizeArmor({ minor: "no", major: 4 })).toBeNull();
    expect(normalizeArmor(null)).toBeNull();
    expect(normalizeArmor({ minor: -3, major: 9 })).toEqual({ minor: 0, major: 9 });
    expect(normalizeArmor({ minor: 5, major: 5 })).toEqual({ minor: 5, major: 6 });
    expect(normalizeCard(card()).armor).toBeNull();
    expect(normalizeWeapon({
      trait: "suerte",
      range: "medio",
      die: "d10",
      bonus: "no",
      damage: "psiquico",
      grip: "tres",
    })).toEqual(defaultWeaponStats());
    expect(normalizeWeapon(null)).toBeNull();
    expect(normalizeCard(card()).weapon).toBeNull();
  });

  it("encuentra el dominio dentro de una clase", () => {
    const sample = card({ classId: fighter.id });
    expect(cardUsesDomain(sample, other.id, [fighter])).toBe(true);
    expect(cardUsesDomain(sample, "otro", [fighter])).toBe(false);
  });
});
