export const CANVAS_W = 742;
export const CANVAS_H = 1039;
export const CARD_TITLE_PX = 50;
export const CARD_RX = 40;
export const GOLD = "#fdec8d";
export const BORDER_STROKE = 5;
export const EDGE_MARGIN = 80;
export const DEFAULT_HEADER_TOP = 40;
export const HEADER_TOP_MAX = 200;

export const WEAPON_FOOTER = {
  height: 156,
  insetX: 28,
  insetBottom: 22,
  gap: 14,
} as const;

export const ARMOR_FOOTER = {
  height: 88,
  insetX: 28,
  insetBottom: 22,
  gap: 14,
} as const;

export const USAGE_MARKS = {
  max: 10,
  size: 56,
  gap: 14,
  right: 30,
} as const;

/** Hueco extra a la derecha para que el texto no pise la columna de diamantes. */
export function usageMarksInset(paddingRight: number): number {
  const need = USAGE_MARKS.size + USAGE_MARKS.right + 8;
  return Math.max(0, need - paddingRight);
}
export const CIRCLE = { cx: 665.5, cy: 75.5, r: 39.5 };

export const PDF = {
  pageW: 210,
  pageH: 297,
  cardW: 63,
  cardH: 88,
  cols: 3,
  rows: 3,
  marginX: 10.5,
  marginY: 16.5,
  markLength: 4,
  markGap: 1.5,
  markStroke: 0.2,
} as const;

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function defaultSeparatorTop(clip: number, separatorHeight: number): number {
  return CANVAS_H * 0.5 - clip * separatorHeight;
}

export function separatorLimits(separatorHeight: number, clip: number): { min: number; max: number } {
  const min = EDGE_MARGIN - clip * separatorHeight;
  const max = CANVAS_H - EDGE_MARGIN - separatorHeight;
  if (min > max) return { min: max, max };
  return { min, max };
}

export function clampSeparatorTop(top: number, separatorHeight: number, clip: number): number {
  const limits = separatorLimits(separatorHeight, clip);
  return clamp(top, limits.min, limits.max);
}

export function clipLine(separatorTop: number, clip: number, separatorHeight: number): number {
  return separatorTop + clip * separatorHeight;
}

export function frameHeight(viewBoxW: number, viewBoxH: number): number {
  return viewBoxH * (CANVAS_W / viewBoxW);
}

/** El adorno de ancestro deja blanco en el centro; el título puede entrar ahí. */
export const ANCESTRY_SHAPE_FILE = "1 separador ancestry.svg";
export const ANCESTRY_BODY_LIFT = 60;
export const ANCESTRY_TITLE_X = 80;

export function textBodyTop(separatorTop: number, frameH: number, paddingTop: number, shapeFile: string | null | undefined): number {
  const lift = shapeFile === ANCESTRY_SHAPE_FILE ? ANCESTRY_BODY_LIFT : 0;
  return separatorTop + frameH + paddingTop - lift;
}

/** Fondo de la capa más alta de la bandera (`2 bandera 3.svg`: y 0, height 241.188). */
export const FLAG_BOTTOM = 241.188;

/** El icono de arma, armadura, objeto y consumible queda alto dentro de la bandera. */
export const EQUIPMENT_LOGO_LIFT = 6;

/** Sin ilustración y con bandera, el título y los bloques empiezan justo debajo. */
export function textBodyBelowFlag(bodyTop: number, paddingTop: number, noImage: boolean, showFlag: boolean): number {
  if (!noImage || !showFlag) return bodyTop;
  return Math.max(bodyTop, FLAG_BOTTOM + paddingTop);
}

/** Desplazamiento del título dentro del cuerpo para que empiece en ANCESTRY_TITLE_X. Null si no es ancestro. */
export function ancestryTitleOffset(paddingLeft: number, shapeFile: string | null | undefined): number | null {
  if (shapeFile !== ANCESTRY_SHAPE_FILE) return null;
  return ANCESTRY_TITLE_X - paddingLeft;
}

export function cardRectMm(indexOnPage: number): { x: number; y: number; w: number; h: number } {
  const col = indexOnPage % PDF.cols;
  const row = Math.floor(indexOnPage / PDF.cols);
  return {
    x: PDF.marginX + col * PDF.cardW,
    y: PDF.marginY + row * PDF.cardH,
    w: PDF.cardW,
    h: PDF.cardH,
  };
}

export function cropMarkSegments(): Segment[] {
  const marks: Segment[] = [];
  const gridW = PDF.cols * PDF.cardW;
  const gridH = PDF.rows * PDF.cardH;
  const xs = Array.from({ length: PDF.cols + 1 }, (_, index) => PDF.marginX + index * PDF.cardW);
  const ys = Array.from({ length: PDF.rows + 1 }, (_, index) => PDF.marginY + index * PDF.cardH);
  for (const x of xs) {
    marks.push({
      x1: x,
      y1: PDF.marginY - PDF.markGap - PDF.markLength,
      x2: x,
      y2: PDF.marginY - PDF.markGap,
    });
    marks.push({
      x1: x,
      y1: PDF.marginY + gridH + PDF.markGap,
      x2: x,
      y2: PDF.marginY + gridH + PDF.markGap + PDF.markLength,
    });
  }
  for (const y of ys) {
    marks.push({
      x1: PDF.marginX - PDF.markGap - PDF.markLength,
      y1: y,
      x2: PDF.marginX - PDF.markGap,
      y2: y,
    });
    marks.push({
      x1: PDF.marginX + gridW + PDF.markGap,
      y1: y,
      x2: PDF.marginX + gridW + PDF.markGap + PDF.markLength,
      y2: y,
    });
  }
  return marks;
}

export function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
  return cleaned || "carta";
}

export function uniqueExportName(name: string, id: string, used: Set<string>): string {
  const base = sanitizeFileName(name);
  const key = base.toLowerCase();
  if (!used.has(key)) {
    used.add(key);
    return base;
  }
  const withId = `${base}-${id.slice(0, 8)}`;
  used.add(withId.toLowerCase());
  return withId;
}

export function zoomImage(
  naturalW: number,
  naturalH: number,
  image: { scale: number; offsetX: number; offsetY: number },
  factor: number,
  anchorX: number,
  anchorY: number,
): { scale: number; offsetX: number; offsetY: number } {
  const nextScale = clamp(image.scale * factor, 0.25, 8);
  const before = imagePlacement(naturalW, naturalH, image.scale, image.offsetX, image.offsetY);
  const localX = before.width ? (anchorX - before.left) / before.width : 0.5;
  const localY = before.height ? (anchorY - before.top) / before.height : 0.5;
  const after = imagePlacement(naturalW, naturalH, nextScale, 0, 0);
  return {
    scale: nextScale,
    offsetX: anchorX - localX * after.width - (CANVAS_W - after.width) / 2,
    offsetY: anchorY - localY * after.height - (CANVAS_H - after.height) / 2,
  };
}

export function fillFraming(): { scale: number; offsetX: number; offsetY: number } {
  return { scale: 1, offsetX: 0, offsetY: 0 };
}

export function fitFraming(naturalW: number, naturalH: number, clipY: number): { scale: number; offsetX: number; offsetY: number } {
  const safeW = Math.max(1, naturalW);
  const safeH = Math.max(1, naturalH);
  const boxH = Math.max(1, clipY);
  const base = Math.max(CANVAS_W / safeW, CANVAS_H / safeH);
  const contain = Math.min(CANVAS_W / safeW, boxH / safeH);
  const scale = contain / base;
  const height = safeH * contain;
  const top = (boxH - height) / 2;
  return { scale, offsetX: 0, offsetY: top - (CANVAS_H - height) / 2 };
}

export function imagePlacement(
  naturalW: number,
  naturalH: number,
  scale: number,
  offsetX: number,
  offsetY: number,
): { left: number; top: number; width: number; height: number } {
  const safeW = Math.max(1, naturalW);
  const safeH = Math.max(1, naturalH);
  const base = Math.max(CANVAS_W / safeW, CANVAS_H / safeH);
  const width = safeW * base * scale;
  const height = safeH * base * scale;
  return {
    left: (CANVAS_W - width) / 2 + offsetX,
    top: (CANVAS_H - height) / 2 + offsetY,
    width,
    height,
  };
}
