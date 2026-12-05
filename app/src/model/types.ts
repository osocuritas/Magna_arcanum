import type { ArmorStats } from "./armor.ts";
import type { CardProfile, WeaponStats } from "./weapon.ts";

export type Ink = "white" | "black";
export type IdentityKind = "none" | "domain" | "class" | "tier";
export type TextMode = "fixed" | "input";
export type TypeTextMode = "inherit" | "fixed" | "input";
export type { ArmorStats, CardProfile, WeaponStats };

export interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
}

export interface FeatureBlock {
  type: "feature";
  title: string;
  body: TextRun[];
}

export interface BulletBlock {
  type: "bullets";
  items: TextRun[][];
}

export type CardBlock = FeatureBlock | BulletBlock;

export interface TextBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Domain {
  id: string;
  name: string;
  color: string;
  logoFile: string;
  ink: Ink;
}

export interface Tier {
  id: string;
  name: string;
  color: string;
  ink: Ink;
  level: number;
}

export interface ClassIdentity {
  id: string;
  name: string;
  primaryDomainId: string;
  secondaryDomainId: string;
}

export interface SeparatorLine {
  mode: TextMode;
  fixedText: string;
  box: TextBox;
}

export interface Separator {
  id: string;
  name: string;
  shapeFile: string;
  plateFile: string | null;
  clip: number;
  textMode: TextMode;
  fixedText: string;
  textColor: string;
  textBox: TextBox;
  secondText: SeparatorLine | null;
}

export interface CardType {
  id: string;
  name: string;
  separatorId: string;
  identity: IdentityKind;
  logoFile: string | null;
  showFlag: boolean;
  showCost: boolean;
  textMode: TypeTextMode;
  fixedText: string;
  noImage: boolean;
  headerTop: number;
  usageMarks: boolean;
  profile: CardProfile;
}

export interface CardImage {
  file: string | null;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface Card {
  id: string;
  name: string;
  folderId: string | null;
  typeId: string;
  domainId: string | null;
  classId: string | null;
  tierId: string | null;
  bannerNumber: number | null;
  stressCost: number | null;
  separatorTop: number;
  bodyFontSize: number;
  secondText: string;
  usageMarks: number;
  weapon: WeaponStats | null;
  armor: ArmorStats | null;
  image: CardImage;
  blocks: CardBlock[];
  updatedAt: string;
}

export interface Folder {
  id: string;
  name: string;
  color?: string;
}

export interface Portrait {
  file: string | null;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface Adventurer {
  id: string;
  name: string;
  portrait: Portrait;
  cardIds: string[];
  updatedAt: string;
}

export interface Settings {
  borderPx: number;
  darken: number;
  gold: string;
  fontFamilyId: string;
  bodyDefaultPx: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TextPadding {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Layout {
  logo1: Rect;
  logo2: Rect;
  textPadding: TextPadding;
  titleMaxPx: number;
  bodyDefaultPx: number;
  costNumberPx: number;
}

export interface FontFiles {
  regular?: string;
  bold?: string;
  italic?: string;
  boldItalic?: string;
}

export interface CustomFont {
  id: string;
  name: string;
  files: FontFiles;
}

export interface LibrarySnapshot {
  settings: Settings;
  layout: Layout;
  folders: Folder[];
  domains: Domain[];
  classes: ClassIdentity[];
  tiers: Tier[];
  separators: Separator[];
  cardTypes: CardType[];
  cards: Card[];
  adventurers: Adventurer[];
  customFonts: CustomFont[];
}
