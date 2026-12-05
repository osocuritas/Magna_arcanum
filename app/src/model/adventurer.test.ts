import { describe, expect, it } from "vitest";
import type { Adventurer, Card, Portrait } from "./types.ts";
import {
  clampPortrait,
  coverRatios,
  keptCardIds,
  ownedCards,
  portraitBox,
  toggleCardId,
  zoomPortrait,
} from "./adventurer.ts";

function portrait(partial: Partial<Portrait> = {}): Portrait {
  return { file: "portrait.jpg", scale: 1, offsetX: 0, offsetY: 0, ...partial };
}

function card(id: string, name = id): Card {
  return {
    id,
    name,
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
  };
}

describe("encuadre del retrato", () => {
  it("cubre el marco 3:4 sin huecos en la escala mínima", () => {
    expect(coverRatios({ w: 300, h: 400 })).toEqual({ w: 1, h: 1 });
    const wide = coverRatios({ w: 800, h: 400 });
    expect(wide.h).toBe(1);
    expect(wide.w).toBeCloseTo(8 / 3);
    expect(coverRatios({ w: 300, h: 800 })).toEqual({ w: 1, h: 2 });
    const fitted = portraitBox(portrait(), { w: 300, h: 400 });
    expect(fitted.left).toBeCloseTo(0);
    expect(fitted.top).toBeCloseTo(0);
    expect(fitted.left + fitted.w).toBeCloseTo(1);
    expect(fitted.top + fitted.h).toBeCloseTo(1);
  });

  it("limita el desplazamiento para que la imagen siga tapando el marco", () => {
    const wide = { w: 800, h: 400 };
    const held = clampPortrait(portrait({ scale: 1, offsetX: 4, offsetY: 4 }), wide);
    expect(held.offsetX).toBeCloseTo(5 / 6);
    expect(held.offsetY).toBeCloseTo(0);
    const exact = clampPortrait(portrait({ scale: 1, offsetX: 0.2, offsetY: -0.2 }), { w: 300, h: 400 });
    expect(exact.offsetX).toBeCloseTo(0);
    expect(exact.offsetY).toBeCloseTo(0);
    expect(clampPortrait(portrait({ scale: 9 }), null).scale).toBe(4);
  });

  it("el zoom mantiene fijo el punto que está bajo el cursor", () => {
    const natural = { w: 600, h: 400 };
    const start = portrait({ scale: 1.5, offsetX: 0.1, offsetY: 0.05 });
    const focus = { x: 0.2, y: 0.8 };
    const zoomed = zoomPortrait(start, 1.4, focus, natural);
    const before = portraitBox(start, natural);
    const after = portraitBox(zoomed, natural);
    const ix = (focus.x - before.left) / before.w;
    const iy = (focus.y - before.top) / before.h;
    expect(zoomed.scale).toBeCloseTo(2.1);
    expect(after.left + ix * after.w).toBeCloseTo(focus.x);
    expect(after.top + iy * after.h).toBeCloseTo(focus.y);
  });
});

describe("cartas del aventurero", () => {
  const adventurer = { cardIds: ["b", "falta", "a", "b"] } as Pick<Adventurer, "cardIds">;

  it("resuelve las cartas en el orden de la lista y se salta las que ya no existen", () => {
    expect(ownedCards(adventurer, [card("a", "Alfa"), card("b", "Beta"), card("c", "Cita")]).map((item) => item.id)).toEqual(["b", "a"]);
  });

  it("añade o quita una carta sin repetirla dentro del mismo aventurero", () => {
    expect(toggleCardId(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleCardId(["a", "b"], "a")).toEqual(["b"]);
  });

  it("al guardar descarta ids huérfanos y duplicados", () => {
    expect(keptCardIds(["b", "falta", "a", "b", "a"], new Set(["a", "b"]))).toEqual(["b", "a"]);
  });
});
