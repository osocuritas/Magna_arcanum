import { describe, expect, it } from "vitest";
import { selectAll, selectionClick, surfaceClick } from "./selection.ts";

const visible = ["a", "b", "c", "d"];

describe("selección de la biblioteca", () => {
  it("un clic normal deja solo esa carta", () => {
    expect(selectionClick({ ids: ["a", "b"], anchor: "a" }, visible, "c", { toggle: false, range: false })).toEqual({
      ids: ["c"],
      anchor: "c",
    });
  });

  it("Ctrl alterna y Mayús marca el rango desde la última", () => {
    const toggled = selectionClick({ ids: ["a"], anchor: "a" }, visible, "b", { toggle: true, range: false });
    expect(toggled).toEqual({ ids: ["a", "b"], anchor: "b" });
    expect(selectionClick(toggled, visible, "b", { toggle: true, range: false }).ids).toEqual(["a"]);
    expect(selectionClick({ ids: ["a"], anchor: "a" }, visible, "d", { toggle: false, range: true })).toEqual({
      ids: ["a", "b", "c", "d"],
      anchor: "a",
    });
    expect(selectionClick({ ids: ["a"], anchor: "b" }, visible, "d", { toggle: true, range: true }).ids).toEqual(["a", "b", "c", "d"]);
  });

  it("sin ancla visible el Mayús no inventa un rango", () => {
    expect(selectionClick({ ids: [], anchor: "z" }, visible, "c", { toggle: false, range: true })).toEqual({ ids: ["c"], anchor: "c" });
  });

  it("Ctrl+A selecciona las visibles", () => {
    expect(selectAll(visible)).toEqual({ ids: ["a", "b", "c", "d"], anchor: "a" });
    expect(selectAll([])).toEqual({ ids: [], anchor: null });
  });
});

describe("clic en la miniatura", () => {
  it("sin selección abre la carta", () => {
    expect(surfaceClick(false, { toggle: false, range: false })).toBe("open");
  });

  it("con selección un clic simple alterna", () => {
    expect(surfaceClick(true, { toggle: false, range: false })).toEqual({ toggle: true, range: false });
  });

  it("Mayús sigue siendo rango y no un alternado simple", () => {
    expect(surfaceClick(false, { toggle: false, range: true })).toEqual({ toggle: false, range: true });
    expect(surfaceClick(true, { toggle: false, range: true })).toEqual({ toggle: false, range: true });
  });

  it("Ctrl sigue alternando, también junto a Mayús", () => {
    expect(surfaceClick(false, { toggle: true, range: false })).toEqual({ toggle: true, range: false });
    expect(surfaceClick(true, { toggle: true, range: false })).toEqual({ toggle: true, range: false });
    expect(surfaceClick(true, { toggle: true, range: true })).toEqual({ toggle: true, range: true });
  });
});
