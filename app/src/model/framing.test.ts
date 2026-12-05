import { describe, expect, it } from "vitest";
import { ANCESTRY_BODY_LIFT, ANCESTRY_SHAPE_FILE, ANCESTRY_TITLE_X, CANVAS_H, CANVAS_W, FLAG_BOTTOM, ancestryTitleOffset, fillFraming, fitFraming, textBodyBelowFlag, textBodyTop, zoomImage } from "./geometry.ts";
import { dragBox } from "../ui/dragBox.ts";

describe("encuadre y cajas", () => {
  it("rellenar vuelve al recorte de portada y ajustar mete la imagen sobre la línea", () => {
    expect(fillFraming()).toEqual({ scale: 1, offsetX: 0, offsetY: 0 });
    const fit = fitFraming(1000, 1000, 400);
    const base = Math.max(CANVAS_W / 1000, CANVAS_H / 1000);
    expect(fit.scale).toBeCloseTo(0.4 / base);
    expect(fit.offsetX).toBe(0);
    expect(fit.offsetY).toBeCloseTo(-(CANVAS_H - 400) / 2);
  });

  it("el texto de ancestro sube al hueco blanco del separador", () => {
    const top = 400;
    const height = 133;
    const padding = 16;
    expect(textBodyTop(top, height, padding, ANCESTRY_SHAPE_FILE)).toBe(top + height + padding - ANCESTRY_BODY_LIFT);
    expect(textBodyTop(top, height, padding, "1 separador community.svg")).toBe(top + height + padding);
    expect(textBodyTop(top, height, padding, null)).toBe(top + height + padding);
  });

  it("sin imagen y con bandera el texto queda justo debajo", () => {
    const padding = 16;
    const high = 113;
    expect(textBodyBelowFlag(high, padding, true, true)).toBe(FLAG_BOTTOM + padding);
    expect(textBodyBelowFlag(high, padding, true, false)).toBe(high);
    expect(textBodyBelowFlag(high, padding, false, true)).toBe(high);
    const alreadyBelow = FLAG_BOTTOM + padding + 40;
    expect(textBodyBelowFlag(alreadyBelow, padding, true, true)).toBe(alreadyBelow);
  });

  it("el título de ancestro empieza en x 80 y el resto sigue centrado", () => {
    expect(ancestryTitleOffset(40, ANCESTRY_SHAPE_FILE)).toBe(ANCESTRY_TITLE_X - 40);
    expect(40 + (ancestryTitleOffset(40, ANCESTRY_SHAPE_FILE) ?? 0)).toBe(80);
    expect(ancestryTitleOffset(40, "1 separador community.svg")).toBeNull();
    expect(ancestryTitleOffset(40, "1 separador domain.svg")).toBeNull();
    expect(ancestryTitleOffset(40, null)).toBeNull();
  });

  it("el zoom mantiene el punto de anclaje", () => {
    const next = zoomImage(800, 600, { scale: 1, offsetX: 0, offsetY: 0 }, 2, CANVAS_W / 2, CANVAS_H / 2);
    expect(next.scale).toBe(2);
    expect(Number.isFinite(next.offsetX)).toBe(true);
    expect(Number.isFinite(next.offsetY)).toBe(true);
  });

  it("arrastra y encoge una caja sin salirse del marco", () => {
    const bounds = { w: 200, h: 100 };
    expect(dragBox({ x: 10, y: 10, w: 40, h: 20 }, "move", -80, -80, bounds)).toEqual({ x: 0, y: 0, w: 40, h: 20 });
    expect(dragBox({ x: 10, y: 10, w: 40, h: 20 }, "se", 5, 4, bounds)).toEqual({ x: 10, y: 10, w: 45, h: 24 });
    expect(dragBox({ x: 10, y: 10, w: 40, h: 20 }, "nw", 30, 20, bounds)).toEqual({ x: 40, y: 30, w: 16, h: 12 });
  });
});
