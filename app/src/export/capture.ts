import { toPng } from "html-to-image";
import { CANVAS_H, CANVAS_W } from "../model/geometry.ts";

export async function captureCard(node: HTMLElement): Promise<string> {
  await document.fonts.ready;
  const images = [...node.querySelectorAll("img")];
  await Promise.all(images.map((image) => (image.decode ? image.decode().catch(() => undefined) : Promise.resolve())));
  return toPng(node, {
    cacheBust: true,
    pixelRatio: 1,
    width: CANVAS_W,
    height: CANVAS_H,
    backgroundColor: "#ffffff",
  });
}
