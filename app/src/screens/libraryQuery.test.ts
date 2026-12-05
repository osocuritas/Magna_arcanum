import { describe, expect, it } from "vitest";
import type { Card, CardType, Tier } from "../model/types.ts";
import { cardsToMove, filterCards, folderCounts, folderSequence, newCardFolder, sortedFolders, visibleSelection } from "./libraryQuery.ts";

function card(partial: Partial<Card>): Card {
  return {
    id: "card-1",
    name: "Golpe",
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
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

const empty = { typeIds: [] as string[], domainIds: [] as string[], classIds: [] as string[], tierIds: [] as string[], query: "", sort: "name" as const };

describe("consulta de la biblioteca", () => {
  it("no mete en borrar ni en duplicar una carta marcada que el filtro oculta", () => {
    const cards = [
      card({ id: "oculta", name: "Árbol", folderId: "mazos" }),
      card({ id: "suelta", name: "nube", folderId: null }),
    ];
    const visible = filterCards(cards, { ...empty, folderId: "none" }, []).map((item) => item.id);
    expect(visible).toEqual(["suelta"]);
    expect(visibleSelection(["oculta", "suelta"], visible)).toEqual(["suelta"]);
  });

  it("Sin carpeta no cuenta las cartas que ya tienen carpeta", () => {
    expect(folderCounts([
      { folderId: "mazos" },
      { folderId: null },
      { folderId: "mazos" },
    ])).toEqual({ all: 3, none: 1, byId: { mazos: 2 } });
  });

  it("compara y ordena el nombre en español", () => {
    const cards = [
      card({ id: "nandu", name: "Ñandú", folderId: null }),
      card({ id: "nube", name: "nube", folderId: null }),
      card({ id: "icaro", name: "ÍCARO", folderId: null }),
    ];
    expect(filterCards(cards, { ...empty, folderId: "all", query: "ícaro" }, []).map((item) => item.id)).toEqual(["icaro"]);
    expect(filterCards(cards, { ...empty, folderId: "all", query: "ñ" }, []).map((item) => item.name)).toEqual(["Ñandú"]);
    expect(filterCards(cards, { ...empty, folderId: "all" }, []).map((item) => item.name)).toEqual(["ÍCARO", "nube", "Ñandú"]);
    expect(cards.map((item) => item.name)).toEqual(["Ñandú", "nube", "ÍCARO"]);
    expect(sortedFolders([{ id: "1", name: "Ñandú" }, { id: "2", name: "nube" }]).map((item) => item.name)).toEqual(["nube", "Ñandú"]);
  });

  it("pone la bandera de menor a mayor y el resto por título", () => {
    const cards = [
      card({ id: "zeta", name: "Zeta", bannerNumber: 10 }),
      card({ id: "uno", name: "1 Alfa", bannerNumber: null }),
      card({ id: "beta", name: "Beta", bannerNumber: 9 }),
      card({ id: "nandu", name: "Ñandú", bannerNumber: null }),
      card({ id: "alfa", name: "Alfa", bannerNumber: 2 }),
      card({ id: "nube", name: "nube", bannerNumber: 2 }),
      card({ id: "arbol", name: "Árbol", bannerNumber: null }),
    ];
    expect(filterCards(cards, { ...empty, folderId: "all" }, []).map((item) => item.id)).toEqual([
      "alfa",
      "nube",
      "beta",
      "zeta",
      "uno",
      "arbol",
      "nandu",
    ]);
  });

  it("la última modificación ordena por fecha y desempata con la bandera", () => {
    const cards = [
      card({ id: "vieja", name: "Alfa", bannerNumber: 1, updatedAt: "2026-01-01T00:00:00.000Z" }),
      card({ id: "nueva", name: "Zeta", bannerNumber: null, updatedAt: "2026-06-01T00:00:00.000Z" }),
      card({ id: "empate-sin", name: "Manzana", bannerNumber: null, updatedAt: "2026-06-01T00:00:00.000Z" }),
      card({ id: "empate-con", name: "Zorro", bannerNumber: 4, updatedAt: "2026-06-01T00:00:00.000Z" }),
    ];
    expect(filterCards(cards, { ...empty, folderId: "all", sort: "updated" }, []).map((item) => item.id)).toEqual([
      "empate-con",
      "empate-sin",
      "nueva",
      "vieja",
    ]);
  });

  it("combina los filtros con O dentro del grupo y Y entre grupos", () => {
    const cards = [
      card({ id: "a", typeId: "t1", domainId: "d1" }),
      card({ id: "b", typeId: "t2", domainId: "d2" }),
      card({ id: "c", typeId: "t1", domainId: "d2" }),
    ];
    expect(filterCards(cards, { ...empty, folderId: "all", typeIds: ["t1", "t2"] }, []).map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(filterCards(cards, { ...empty, folderId: "all", typeIds: ["t1"], domainIds: ["d2"] }, []).map((item) => item.id)).toEqual(["c"]);
    expect(filterCards(cards, { ...empty, folderId: "all", domainIds: ["d1", "d2"] }, []).map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(filterCards([
      card({ id: "comun", tierId: "comun" }),
      card({ id: "raro", tierId: "raro" }),
      card({ id: "suelto" }),
    ], { ...empty, folderId: "all", tierIds: ["comun", "raro"] }, []).map((item) => item.id)).toEqual(["comun", "raro"]);
  });

  it("ordena un tier por su nivel y no por el número guardado en la carta", () => {
    const types: CardType[] = [{
      id: "arma",
      name: "Arma",
      separatorId: "sep",
      identity: "tier",
      logoFile: "item_arma.svg",
      showFlag: true,
      showCost: false,
      textMode: "fixed",
      fixedText: "Arma",
      noImage: true,
      headerTop: 40,
      usageMarks: false,
      profile: "weapon",
    }];
    const tiers: Tier[] = [
      { id: "legendario", name: "Legendario", color: "#d4ae57", ink: "black", level: 5 },
      { id: "comun", name: "Común", color: "#888888", ink: "white", level: 1 },
    ];
    const cards = [
      card({ id: "alto", name: "Alfa", typeId: "arma", tierId: "legendario", bannerNumber: 1 }),
      card({ id: "bajo", name: "Zeta", typeId: "arma", tierId: "comun", bannerNumber: 9 }),
      card({ id: "dominio", name: "Beta", typeId: "otro", bannerNumber: 2 }),
    ];
    expect(filterCards(cards, { ...empty, folderId: "all" }, [], types, tiers).map((item) => item.id)).toEqual(["bajo", "dominio", "alto"]);
  });

  it("las flechas recorren la carpeta de la carta, no el filtro", () => {
    const cards = [
      card({ id: "fuera", name: "Alfa", folderId: "otras", bannerNumber: 1 }),
      card({ id: "dos", name: "Zeta", folderId: "mazo", bannerNumber: 2 }),
      card({ id: "uno", name: "Beta", folderId: "mazo", bannerNumber: 1 }),
    ];
    expect(folderSequence(cards, [], "mazo")).toEqual(["uno", "dos"]);
    expect(folderSequence(cards, [], null)).toEqual([]);
  });

  it("arrastra la selección visible si la carta ya estaba marcada", () => {
    expect(cardsToMove("a", ["a", "b"])).toEqual(["a", "b"]);
    expect(cardsToMove("c", ["a", "b"])).toEqual(["c"]);
    expect(newCardFolder("all")).toBeNull();
    expect(newCardFolder("none")).toBeNull();
    expect(newCardFolder("mazos")).toBe("mazos");
  });
});
