import { describe, expect, it } from "vitest";
import { createMemoryDraftStore } from "./library/drafts.ts";
import { readableInk } from "./model/color.ts";
import { matchTerms } from "./model/glossary.ts";
import { createHistory, pushHistory, redoHistory, undoHistory } from "./model/history.ts";
import { marqueeHits } from "./screens/marquee.ts";
import { typeCounts } from "./screens/libraryQuery.ts";
import { rankCommands } from "./ui/commands.ts";
import { logoLabel } from "./ui/typeIcon.ts";
import type { Card } from "./model/types.ts";

describe("historial", () => {
  it("agrupa el mismo campo y deshace", () => {
    let state = createHistory("a");
    state = pushHistory(state, "ab", "name", 1000);
    state = pushHistory(state, "abc", "name", 1400);
    expect(state.past).toEqual(["a"]);
    expect(state.present).toBe("abc");
    state = undoHistory(state);
    expect(state.present).toBe("a");
    state = redoHistory(state);
    expect(state.present).toBe("abc");
  });

  it("separa los cambios lejanos", () => {
    let state = createHistory("a");
    state = pushHistory(state, "b", "name", 1000);
    state = pushHistory(state, "c", "name", 2000);
    expect(state.past).toEqual(["a", "b"]);
  });
});

describe("borradores en memoria", () => {
  const card = { id: "c1", name: "Rayo" } as Card;

  it("guarda, lista y descarta", async () => {
    const store = createMemoryDraftStore();
    await store.put({ id: "c1", card, image: null, imageTouched: false, isNew: true, savedSig: null, at: "2026-01-01T00:00:00.000Z" });
    expect((await store.list()).map((draft) => draft.id)).toEqual(["c1"]);
    expect((await store.get("c1"))?.isNew).toBe(true);
    await store.remove("c1");
    expect(await store.get("c1")).toBeNull();
  });
});

describe("tinta legible", () => {
  it("usa tinta oscura sobre el oro y clara sobre un dominio oscuro", () => {
    expect(readableInk("#d4ae57")).toBe("#2a2112");
    expect(readableInk("#1b1510")).toBe("#f4ead8");
  });
});

describe("nombres de logo", () => {
  it("traduce los dominios conocidos", () => {
    expect(logoLabel("domain_arcana.svg")).toBe("Arcano");
    expect(logoLabel("domain_midnight.svg")).toBe("Sombras");
    expect(logoLabel("domain_custom.svg")).toBe("Custom");
  });
});

describe("glosario", () => {
  it("pide al menos tres letras y encuentra la forma canónica", () => {
    expect(matchTerms("es")).toEqual([]);
    expect(matchTerms("esp").map((term) => term.label)).toContain("Esperanza");
    expect(matchTerms("estres").some((term) => term.label === "Estrés")).toBe(true);
  });
});

describe("recuento y marquesina", () => {
  it("cuenta tipos", () => {
    expect(typeCounts([{ typeId: "a" }, { typeId: "a" }, { typeId: "b" }])).toEqual({ a: 2, b: 1 });
  });

  it("devuelve las cartas que toca el rectángulo", () => {
    const hits = marqueeHits(
      { x: 10, y: 10, w: 40, h: 20 },
      [
        { id: "in", box: { x: 20, y: 12, w: 10, h: 10 } },
        { id: "out", box: { x: 80, y: 80, w: 10, h: 10 } },
      ],
    );
    expect(hits).toEqual(["in"]);
  });
});

describe("paleta de órdenes", () => {
  it("ordena sin distinguir acentos y prefiere el inicio", () => {
    const ranked = rankCommands(
      [{ label: "Marca arcana" }, { label: "Árcano" }, { label: "Clase" }],
      "arcan",
    );
    expect(ranked.map((item) => item.label)).toEqual(["Árcano", "Marca arcana"]);
  });
});
