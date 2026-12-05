export interface PieceImage {
  href: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ParsedPiece {
  file: string;
  text: string;
  viewBox: { w: number; h: number };
  image: PieceImage | null;
}

function attr(source: string, name: string): number | null {
  const match = source.match(new RegExp(`(?:^|\\s)${name}="([\\d.]+)"`));
  return match ? Number(match[1]) : null;
}

export function parseSvg(file: string, text: string): ParsedPiece {
  const viewBox = text.match(/viewBox="\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s*"/);
  const box = {
    w: viewBox ? Number(viewBox[1]) : 742,
    h: viewBox ? Number(viewBox[2]) : 1039,
  };
  const imageTag = text.match(/<image\b([^>]*)>/);
  if (!imageTag) return { file, text, viewBox: box, image: null };
  const source = imageTag[1];
  const href = source.match(/base64,([A-Za-z0-9+/=]+)/);
  return {
    file,
    text,
    viewBox: box,
    image: {
      href: href?.[1] ?? "",
      x: attr(source, "x") ?? 0,
      y: attr(source, "y") ?? 0,
      w: attr(source, "width") ?? box.w,
      h: attr(source, "height") ?? box.h,
    },
  };
}

export function sanitizeSvg(text: string): string {
  return text.replace(/<script[\s\S]*?<\/script>/gi, "");
}

export function inkHint(text: string): "white" | "black" {
  return /fill-black/.test(text) ? "black" : "white";
}
