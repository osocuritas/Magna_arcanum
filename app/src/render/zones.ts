export type ZoneId = "plate" | "secondText" | "image" | "heading" | "flag" | "cost" | "marks" | "weapon" | "armor" | "separator" | "border" | `block-${number}`;

const NAMED: ZoneId[] = ["plate", "secondText", "image", "heading", "flag", "cost", "marks", "weapon", "armor", "separator", "border"];

export function blockZone(index: number): ZoneId {
  return `block-${index}`;
}

export function asZones(value: ZoneId | readonly ZoneId[] | null | undefined): ZoneId[] {
  if (!value) return [];
  return typeof value === "string" ? [value] : [...value];
}

export function zoneMark(id: ZoneId, hot: readonly ZoneId[], warm: readonly ZoneId[]): string {
  if (hot.includes(id)) return "is-hot";
  if (warm.includes(id)) return "is-warm";
  return "";
}

export function zoneFrom(target: EventTarget | null): ZoneId | null {
  if (!(target instanceof Element)) return null;
  const zone = target.closest("[data-zone]")?.getAttribute("data-zone");
  if (!zone) return null;
  if ((NAMED as string[]).includes(zone)) return zone as ZoneId;
  if (/^block-\d+$/.test(zone)) return zone as ZoneId;
  return null;
}
