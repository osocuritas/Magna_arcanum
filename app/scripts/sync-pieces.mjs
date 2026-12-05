import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "..", "..", "svg cartas");
const destination = join(here, "..", "public", "pieces");
mkdirSync(destination, { recursive: true });
for (const name of readdirSync(source)) {
  if (name.endsWith(".svg")) cpSync(join(source, name), join(destination, name));
}
