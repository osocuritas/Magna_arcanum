export function recolorSvg(root: ParentNode, color: string): void {
  const svg = root.querySelector("svg");
  if (!svg) return;
  svg.querySelectorAll("path").forEach((path) => {
    path.setAttribute("fill", color);
    path.style.fill = color;
  });
  tintSilhouette(svg, color);
  svg.setAttribute("fill", color);
  svg.style.fill = color;
  try {
    const bounds = svg.getBBox();
    if (bounds.width > 0 && bounds.height > 0) {
      svg.setAttribute("viewBox", `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`);
    }
  } catch {
    // El logo sigue viéndose aunque el navegador no mida el trazo.
  }
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
}

function imageHref(image: Element): string {
  return image.getAttribute("href") || image.getAttribute("xlink:href") || "";
}

/** Una silueta negra incrustada se pinta con la tinta, conservando su transparencia. */
function tintSilhouette(svg: SVGSVGElement, color: string): void {
  const image = svg.querySelector("image");
  if (!image) return;
  const source = image.dataset.tintSource || imageHref(image);
  if (!source.startsWith("data:image/")) return;
  image.dataset.tintSource = source;
  if (image.dataset.tintColor === color && imageHref(image) !== source) return;
  image.dataset.tintColor = color;
  const bitmap = new Image();
  bitmap.onload = () => {
    if (!image.isConnected || image.dataset.tintColor !== color) return;
    const width = bitmap.naturalWidth;
    const height = bitmap.naturalHeight;
    if (width === 0 || height === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(bitmap, 0, 0);
    if (!isBlackSilhouette(ctx, width, height)) return;
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
    image.setAttribute("href", canvas.toDataURL("image/png"));
  };
  bitmap.src = source;
}

function isBlackSilhouette(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / 2500)));
  const data = ctx.getImageData(0, 0, width, height).data;
  let opaque = 0;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const index = (y * width + x) * 4;
      if (data[index + 3] < 16) continue;
      opaque += 1;
      if (data[index] > 12 || data[index + 1] > 12 || data[index + 2] > 12) return false;
    }
  }
  return opaque > 0;
}
