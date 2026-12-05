import { clamp } from "../model/geometry.ts";
import type { TextBox } from "../model/types.ts";

export type DragMode = "move" | "nw" | "ne" | "sw" | "se";

export function dragBox(box: TextBox, mode: DragMode, dx: number, dy: number, bounds: { w: number; h: number }): TextBox {
  let x = box.x;
  let y = box.y;
  let w = box.w;
  let h = box.h;
  if (mode === "move") {
    x += dx;
    y += dy;
  }
  if (mode === "se") {
    w += dx;
    h += dy;
  }
  if (mode === "ne") {
    y += dy;
    w += dx;
    h -= dy;
  }
  if (mode === "sw") {
    x += dx;
    w -= dx;
    h += dy;
  }
  if (mode === "nw") {
    x += dx;
    y += dy;
    w -= dx;
    h -= dy;
  }
  w = Math.max(16, Math.min(bounds.w, w));
  h = Math.max(12, Math.min(bounds.h, h));
  x = clamp(x, 0, Math.max(0, bounds.w - w));
  y = clamp(y, 0, Math.max(0, bounds.h - h));
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}
