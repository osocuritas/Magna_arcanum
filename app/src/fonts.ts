import type { CustomFont } from "./model/types.ts";

export const BUNDLED_FONTS = [
  { id: "source-sans-3", label: "Source Sans 3", family: "Source Sans 3", synthetic: false },
  { id: "literata", label: "Literata", family: "Literata", synthetic: false },
  { id: "alegreya", label: "Alegreya", family: "Alegreya", synthetic: false },
  { id: "cinzel", label: "Cinzel", family: "Cinzel", synthetic: true },
];

export function resolveFont(id: string, custom: CustomFont[]): { family: string; warning: string | null } {
  const bundled = BUNDLED_FONTS.find((font) => font.id === id);
  if (bundled) {
    return {
      family: bundled.family,
      warning: bundled.synthetic ? "Cinzel no trae cursiva. Ese estilo se sintetiza." : null,
    };
  }
  const found = custom.find((font) => font.id === id);
  if (!found?.files.regular) {
    return { family: "Source Sans 3", warning: "No está la fuente elegida. Se usa Source Sans 3." };
  }
  const missing = !found.files.bold || !found.files.italic || !found.files.boldItalic;
  return {
    family: `ga-${found.id}`,
    warning: missing ? "Falta algún estilo de la fuente importada. Se sintetiza." : null,
  };
}

export async function registerCustomFonts(fonts: CustomFont[], blobs: Record<string, string>): Promise<void> {
  const styles = [
    ["regular", "400", "normal"],
    ["bold", "700", "normal"],
    ["italic", "400", "italic"],
    ["boldItalic", "700", "italic"],
  ] as const;
  for (const font of fonts) {
    for (const [key, weight, style] of styles) {
      const rel = font.files[key];
      const url = rel ? blobs[rel] : undefined;
      if (!url) continue;
      const face = new FontFace(`ga-${font.id}`, `url("${url}")`, { weight, style });
      try {
        document.fonts.add(await face.load());
      } catch {
        // Una fuente dañada no bloquea el resto de la biblioteca.
      }
    }
  }
}
