import { effectiveTextMode } from "../../model/resolve.ts";
import type { CardType, Separator } from "../../model/types.ts";
import type { ZoneId } from "../../render/zones.ts";

export function zonesForField(field: string, type: CardType, separator: Separator): ZoneId[] {
  if (field === "heading") {
    const zones: ZoneId[] = ["heading"];
    if (type.identity === "none" && effectiveTextMode(type, separator) !== "fixed") zones.push("plate");
    return zones;
  }
  if (field === "plate" || field === "secondText" || field === "image" || field === "flag" || field === "cost" || field === "marks" || field === "weapon" || field === "armor" || field === "separator" || field === "border") {
    return [field];
  }
  if (/^block-\d+$/.test(field)) return [field as ZoneId];
  return [];
}

export function fieldForZone(zone: ZoneId): string | null {
  if (zone === "border") return null;
  return zone;
}

export function sectionForZone(zone: ZoneId): "text" | "essence" | "image" | "fine" | "weapon" | "armor" {
  if (zone === "image") return "image";
  if (zone === "heading" || zone.startsWith("block")) return "text";
  if (zone === "separator") return "fine";
  if (zone === "weapon") return "weapon";
  if (zone === "armor") return "armor";
  return "essence";
}
