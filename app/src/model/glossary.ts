export type TermFormat = "resource" | "range" | "plain";

export interface GlossaryTerm {
  id: string;
  label: string;
  aliases: string[];
  format: TermFormat;
}

/** Términos del glosario de juego, con la forma en que deben escribirse. */
export const GLOSSARY: GlossaryTerm[] = [
  { id: "hope", label: "Esperanza", aliases: ["esperanza", "hope"], format: "resource" },
  { id: "fear", label: "Miedo", aliases: ["miedo", "fear"], format: "resource" },
  { id: "stress", label: "Estrés", aliases: ["estres", "estrés", "stress"], format: "resource" },
  { id: "evasion", label: "Evasión", aliases: ["evasion", "evasión"], format: "resource" },
  { id: "proficiency", label: "Competencia", aliases: ["competencia", "proficiency"], format: "resource" },
  { id: "trait", label: "rasgo", aliases: ["rasgo", "trait"], format: "plain" },
  { id: "spellcast", label: "tirada de hechizos", aliases: ["hechizos", "spellcast"], format: "plain" },
  { id: "action", label: "tirada de acción", aliases: ["accion", "acción"], format: "plain" },
  { id: "attack", label: "tirada de ataque", aliases: ["ataque"], format: "plain" },
  { id: "reaction", label: "tirada de reacción", aliases: ["reaccion", "reacción"], format: "plain" },
  { id: "damage", label: "tirada de daño", aliases: ["daño", "dano"], format: "plain" },
  { id: "melee", label: "cuerpo a cuerpo", aliases: ["cuerpo", "melee"], format: "range" },
  { id: "very-close", label: "muy cerca", aliases: ["muy cerca"], format: "range" },
  { id: "close", label: "cerca", aliases: ["cerca", "close"], format: "range" },
  { id: "far", label: "lejos", aliases: ["lejos", "far"], format: "range" },
  { id: "very-far", label: "muy lejos", aliases: ["muy lejos"], format: "range" },
  { id: "vulnerable", label: "Vulnerable", aliases: ["vulnerable"], format: "resource" },
  { id: "restrained", label: "Inmovilizado", aliases: ["inmovilizado"], format: "resource" },
  { id: "stunned", label: "Aturdido", aliases: ["aturdido"], format: "resource" },
  { id: "hidden", label: "Escondido", aliases: ["escondido"], format: "resource" },
  { id: "cloaked", label: "Oculto", aliases: ["oculto"], format: "resource" },
];

export function foldTerm(text: string): string {
  return text.toLocaleLowerCase("es").normalize("NFD").replace(/\p{M}/gu, "");
}

export function matchTerms(query: string): GlossaryTerm[] {
  const folded = foldTerm(query.trim());
  if (folded.length < 3) return [];
  return GLOSSARY.filter((term) => foldTerm(term.label).includes(folded) || term.aliases.some((alias) => foldTerm(alias).includes(folded))).slice(0, 6);
}
