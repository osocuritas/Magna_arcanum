import { describe, expect, it } from "vitest";
import type { Card, CardType, ClassIdentity } from "./types.ts";
import { countClassUsage, countDomainUsage, countSeparatorUsage, countTierUsage, countTypeUsage, otherTypesUsingSeparator, usageLabel } from "./usage.ts";

function card(partial: Partial<Card>): Card {
  return {
    id: "c",
    name: "Carta",
    folderId: null,
    typeId: "tipo",
    domainId: null,
    classId: null,
    tierId: null,
    bannerNumber: null,
    stressCost: null,
    separatorTop: 400,
    bodyFontSize: 26,
    secondText: "",
    usageMarks: 0,
    weapon: null,
    armor: null,
    image: { file: null, scale: 1, offsetX: 0, offsetY: 0 },
    blocks: [],
    updatedAt: "",
    ...partial,
  };
}

const types: CardType[] = [
  { id: "ta", name: "Ancestro", separatorId: "sa", identity: "none", logoFile: null, showFlag: false, showCost: false, textMode: "inherit", fixedText: "", noImage: false, headerTop: 40, usageMarks: false, profile: "none" },
  { id: "td", name: "Dominio", separatorId: "sd", identity: "domain", logoFile: null, showFlag: true, showCost: true, textMode: "inherit", fixedText: "", noImage: false, headerTop: 40, usageMarks: false, profile: "none" },
  { id: "extra", name: "Variante", separatorId: "sd", identity: "domain", logoFile: null, showFlag: true, showCost: false, textMode: "inherit", fixedText: "", noImage: false, headerTop: 40, usageMarks: false, profile: "none" },
];

const classes: ClassIdentity[] = [{ id: "cls", name: "Hechicero", primaryDomainId: "arcana", secondaryDomainId: "valor" }];

describe("uso de las reglas", () => {
  const cards = [
    card({ id: "1", typeId: "td", domainId: "arcana" }),
    card({ id: "2", typeId: "ta" }),
    card({ id: "3", typeId: "extra", classId: "cls" }),
  ];

  it("cuenta dominio, clase, tipo y separador", () => {
    expect(countDomainUsage(cards, classes, "arcana")).toBe(2);
    expect(countDomainUsage(cards, classes, "valor")).toBe(1);
    expect(countClassUsage(cards, "cls")).toBe(1);
    expect(countTierUsage([...cards, card({ id: "4", tierId: "comun" })], "comun")).toBe(1);
    expect(countTypeUsage(cards, "td")).toBe(1);
    expect(countSeparatorUsage(cards, types, "sd")).toBe(2);
    expect(otherTypesUsingSeparator(types, "sd", "td").map((type) => type.id)).toEqual(["extra"]);
  });

  it("escribe el uso en singular y en plural", () => {
    expect(usageLabel(0)).toBe("Ninguna carta lo usa");
    expect(usageLabel(1)).toBe("Se usa en 1 carta");
    expect(usageLabel(12)).toBe("Se usa en 12 cartas");
  });
});
