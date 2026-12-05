import { darken, inkHex } from "./color.ts";
import { DEFAULT_HEADER_TOP, HEADER_TOP_MAX, USAGE_MARKS, clamp } from "./geometry.ts";
import type { Card, CardType, ClassIdentity, Domain, LibrarySnapshot, Separator, TextMode, Tier } from "./types.ts";
import { armorFace, defaultArmorStats, normalizeArmor, type ArmorFace } from "./armor.ts";
import { defaultWeaponStats, normalizeWeapon, weaponFace, type WeaponFace } from "./weapon.ts";

export interface ResolvedCard {
  warnings: string[];
  plateText: string;
  secondPlateText: string;
  textColor: string;
  showFlag: boolean;
  showCost: boolean;
  primary: string | null;
  secondary: string | null;
  topLogo: string | null;
  bottomLogo: string | null;
  bannerNumber: number | null;
  stressCost: number | null;
  noImage: boolean;
  showUsageMarks: boolean;
  separatorTop: number;
  usageMarks: number;
  weapon: WeaponFace | null;
  armor: ArmorFace | null;
  separator: Separator | null;
}

export function effectiveTextMode(type: CardType | undefined, separator: Separator | undefined): TextMode {
  if (!type || !separator || type.textMode === "inherit") return separator?.textMode ?? "input";
  return type.textMode;
}

export function fixedPlateText(type: CardType | undefined, separator: Separator | undefined): string {
  if (!type || !separator) return "";
  return type.textMode === "inherit" ? separator.fixedText : type.fixedText;
}

function domainById(domains: Domain[], id: string | null): Domain | undefined {
  if (!id) return undefined;
  return domains.find((domain) => domain.id === id);
}

function tierById(tiers: Tier[], id: string | null): Tier | undefined {
  if (!id) return undefined;
  return tiers.find((tier) => tier.id === id);
}

export function resolveCard(card: Card, library: Pick<LibrarySnapshot, "domains" | "classes" | "tiers" | "separators" | "cardTypes" | "settings">): ResolvedCard {
  const warnings: string[] = [];
  const type = library.cardTypes.find((item) => item.id === card.typeId);
  if (!type) warnings.push("Falta el tipo de carta.");
  const separator = type ? library.separators.find((item) => item.id === type.separatorId) : undefined;
  if (type && !separator) warnings.push("Falta el separador.");

  const mode = effectiveTextMode(type, separator);
  const identity = type?.identity ?? "none";
  let plateText = "";
  if (identity === "none") plateText = mode === "fixed" ? fixedPlateText(type, separator) : card.name;
  const secondLine = separator?.secondText;
  const secondPlateText = !secondLine ? "" : secondLine.mode === "fixed" ? secondLine.fixedText : (card.secondText ?? "");
  let showFlag = !!type?.showFlag;
  const showCost = !!type?.showCost;

  let primary: string | null = null;
  let secondary: string | null = null;
  let textColor = separator?.textColor || "#1a1a1a";
  let topLogo: string | null = null;
  let bottomLogo: string | null = null;
  let tierLevel: number | null = null;

  if (identity === "domain") {
    const domain = domainById(library.domains, card.domainId);
    if (!domain) warnings.push("Falta el dominio.");
    if (domain) {
      plateText = domain.name;
      primary = domain.color;
      secondary = darken(domain.color, library.settings.darken);
      textColor = inkHex(domain.ink);
      if (showFlag) bottomLogo = domain.logoFile;
    }
  }

  if (identity === "tier") {
    showFlag = true;
    const tier = tierById(library.tiers, card.tierId);
    if (!tier) warnings.push("Falta el tier.");
    if (tier) {
      plateText = tier.name;
      primary = tier.color;
      secondary = darken(tier.color, library.settings.darken);
      textColor = inkHex(tier.ink);
      tierLevel = tier.level;
    }
    if (type?.logoFile) bottomLogo = type.logoFile;
    else warnings.push("Falta el logotipo del tipo.");
  }

  if (identity === "class") {
    const classIdentity = library.classes.find((item) => item.id === card.classId);
    if (!classIdentity) warnings.push("Falta la clase.");
    if (classIdentity) plateText = classIdentity.name;
    const primaryDomain = classIdentity ? domainById(library.domains, classIdentity.primaryDomainId) : undefined;
    const secondaryDomain = classIdentity ? domainById(library.domains, classIdentity.secondaryDomainId) : undefined;
    if (classIdentity && !primaryDomain) warnings.push("Falta el dominio primario de la clase.");
    if (classIdentity && !secondaryDomain) warnings.push("Falta el dominio secundario de la clase.");
    if (primaryDomain && secondaryDomain) {
      primary = primaryDomain.color;
      secondary = secondaryDomain.color;
      textColor = inkHex(primaryDomain.ink);
      if (showFlag) {
        topLogo = primaryDomain.logoFile;
        bottomLogo = secondaryDomain.logoFile;
      }
    }
  }

  const noImage = type?.noImage === true;
  const showUsageMarks = type?.usageMarks === true;
  const header = Number(type?.headerTop);
  const separatorTop = noImage
    ? clamp(Number.isFinite(header) ? header : DEFAULT_HEADER_TOP, 0, HEADER_TOP_MAX)
    : card.separatorTop;
  const marks = Math.round(Number(card.usageMarks));
  const usageMarks = showUsageMarks && Number.isFinite(marks) ? clamp(marks, 0, USAGE_MARKS.max) : 0;
  const weaponStats = type?.profile === "weapon" ? normalizeWeapon(card.weapon) ?? defaultWeaponStats() : null;
  const armorStats = type?.profile === "armor" ? normalizeArmor(card.armor) ?? defaultArmorStats() : null;

  return {
    warnings,
    plateText,
    secondPlateText,
    textColor,
    showFlag,
    showCost,
    primary,
    secondary,
    topLogo,
    bottomLogo,
    bannerNumber: identity === "tier" ? (showFlag ? tierLevel : null) : showFlag && identity !== "class" ? card.bannerNumber : null,
    stressCost: showCost ? card.stressCost : null,
    noImage,
    showUsageMarks,
    separatorTop,
    usageMarks,
    weapon: weaponStats ? weaponFace(weaponStats) : null,
    armor: armorStats ? armorFace(armorStats) : null,
    separator: separator ?? null,
  };
}

export function cardUsesDomain(card: Card, domainId: string, classes: ClassIdentity[]): boolean {
  if (card.domainId === domainId) return true;
  const classIdentity = classes.find((item) => item.id === card.classId);
  if (!classIdentity) return false;
  return classIdentity.primaryDomainId === domainId || classIdentity.secondaryDomainId === domainId;
}
