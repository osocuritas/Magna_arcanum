import { lerpRgb, parseHex, type Rgb } from "../model/color.ts";

export interface PaintRequest {
  mode: "keep" | "fill" | "gradient";
  fill: string;
  secondary: string;
  borderPx: number;
  gold: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo leer la pieza"));
    image.src = src;
  });
}

function writeColor(data: Uint8ClampedArray, index: number, color: Rgb): void {
  data[index] = color.r;
  data[index + 1] = color.g;
  data[index + 2] = color.b;
}

function touchesOutside(inside: Uint8Array, x: number, y: number, width: number, height: number, radius: number): boolean {
  const reach = radius * radius;
  for (let dy = -radius; dy <= radius; dy += 1) {
    const yy = y + dy;
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (dx * dx + dy * dy > reach) continue;
      const xx = x + dx;
      if (xx < 0 || yy < 0 || xx >= width || yy >= height || inside[yy * width + xx] === 0) return true;
    }
  }
  return false;
}

export async function paintPng(base64: string, request: PaintRequest): Promise<HTMLCanvasElement> {
  const image = await loadImage(`data:image/png;base64,${base64}`);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return canvas;
  context.drawImage(image, 0, 0);
  if (request.mode === "keep") return canvas;

  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;
  const fill = parseHex(request.fill);
  const secondary = parseHex(request.secondary);
  const gold = parseHex(request.gold);
  const radius = request.mode === "fill" ? Math.max(0, Math.round(request.borderPx)) : 0;
  const inside = new Uint8Array(width * height);
  for (let pixel = 0; pixel < inside.length; pixel += 1) inside[pixel] = data[pixel * 4 + 3] >= 16 ? 1 : 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x;
      if (inside[pixel] === 0) continue;
      const index = pixel * 4;
      if (request.mode === "gradient") {
        const mix = width <= 1 ? 0 : x / (width - 1);
        writeColor(data, index, lerpRgb(fill, secondary, mix));
        continue;
      }
      const edge = radius > 0 && touchesOutside(inside, x, y, width, height, radius);
      writeColor(data, index, edge ? gold : fill);
    }
  }
  context.putImageData(imageData, 0, 0);
  return canvas;
}

export function cropToAlpha(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return canvas;
  const width = canvas.width;
  const height = canvas.height;
  const data = context.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] < 16) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return canvas;
  const cropped = document.createElement("canvas");
  cropped.width = maxX - minX + 1;
  cropped.height = maxY - minY + 1;
  cropped.getContext("2d")?.drawImage(canvas, minX, minY, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
  return cropped;
}

export async function canvasUrl(canvas: HTMLCanvasElement): Promise<string> {
  return canvas.toDataURL("image/png");
}
