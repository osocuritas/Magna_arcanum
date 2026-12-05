export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function parseHex(hex: string): Rgb {
  const raw = hex.trim().replace("#", "");
  const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
  const value = Number.parseInt(full.slice(0, 6), 16);
  if (!Number.isFinite(value) || full.length < 6) return { r: 0, g: 0, b: 0 };
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function toHex({ r, g, b }: Rgb): string {
  const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}

export function darken(hex: string, amount: number): string {
  const mix = Math.max(0, Math.min(0.5, amount));
  const color = parseHex(hex);
  return toHex({
    r: color.r * (1 - mix),
    g: color.g * (1 - mix),
    b: color.b * (1 - mix),
  });
}

export function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const mix = Math.max(0, Math.min(1, t));
  return {
    r: a.r + (b.r - a.r) * mix,
    g: a.g + (b.g - a.g) * mix,
    b: a.b + (b.b - a.b) * mix,
  };
}

/** Oro oscuro para un borde que se lea sobre el blanco de la carta. */
export function deepGold(hex: string): string {
  return toHex(lerpRgb(parseHex(hex), parseHex("#5c4010"), 0.78));
}

export function inkHex(ink: "white" | "black"): string {
  return ink === "white" ? "#ffffff" : "#111111";
}

function linearChannel(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Tinta oscura sobre colores claros (el oro) y clara sobre los dominios oscuros. */
export function readableInk(hex: string): string {
  const color = parseHex(hex);
  const luminance = 0.2126 * linearChannel(color.r) + 0.7152 * linearChannel(color.g) + 0.0722 * linearChannel(color.b);
  return luminance > 0.38 ? "#2a2112" : "#f4ead8";
}
