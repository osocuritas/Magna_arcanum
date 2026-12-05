export type FontRole = "regular" | "bold" | "italic" | "boldItalic";

const ROLES: Array<{ role: FontRole; pattern: RegExp }> = [
  { role: "boldItalic", pattern: /bold\s*italic|bold\s*oblique|italic\s*bold|bolditalic|boldoblique/i },
  { role: "italic", pattern: /italic|oblique/i },
  { role: "bold", pattern: /bold/i },
  { role: "regular", pattern: /regular|roman|book/i },
];

export interface FontGuess {
  family: string;
  roles: Partial<Record<FontRole, string>>;
  ambiguous: string[];
}

function stemOf(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}

function familyOf(stem: string): string {
  const cleaned = stem
    .replace(/bold\s*italic|bold\s*oblique|italic\s*bold|bolditalic|boldoblique|italic|oblique|bold|regular|roman|book/ig, " ")
    .replace(/[^0-9a-zA-ZÁÉÍÓÚÜÑáéíóúüñ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || stem;
}

export function classifyFontFiles(names: string[]): FontGuess {
  const roles: Partial<Record<FontRole, string>> = {};
  const ambiguous: string[] = [];
  const plain: string[] = [];
  const families: string[] = [];
  for (const name of names) {
    const stem = stemOf(name);
    families.push(familyOf(stem));
    const match = ROLES.find((item) => item.pattern.test(stem));
    if (!match) {
      plain.push(name);
      continue;
    }
    if (roles[match.role]) ambiguous.push(name);
    else roles[match.role] = name;
  }
  if (!roles.regular && plain.length > 0) {
    roles.regular = plain[0];
    ambiguous.push(...plain.slice(1));
  } else {
    ambiguous.push(...plain);
  }
  const unique = [...new Set(families.filter(Boolean))];
  const family = unique.slice().sort((a, b) => a.length - b.length)[0] ?? "Fuente";
  return { family, roles, ambiguous };
}
