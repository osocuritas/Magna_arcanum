export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function marqueeBox(x1: number, y1: number, x2: number, y2: number): Box {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
  };
}

export function boxesIntersect(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function marqueeHits(marquee: Box, items: Array<{ id: string; box: Box }>): string[] {
  return items.filter((item) => boxesIntersect(marquee, item.box)).map((item) => item.id);
}
