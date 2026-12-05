import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SEED_IDS, seedSeparators, seedTypes } from "../src/model/seed.ts";
import { defaultLayout, defaultSettings } from "../src/model/defaults.ts";
import type { Card, TextRun } from "../src/model/types.ts";
import App from "../src/App.tsx";

const here = path.dirname(fileURLToPath(import.meta.url));
const piecesDir = path.resolve(here, "../public/pieces");
const cssPath = path.resolve(here, "../src/index.css");
const outPath = path.resolve(here, "../../interfaz.html");
const libraryLabel = "Documentos\\Gran Arcanum";

const store = new Map<string, string>();
const fetched: string[] = [];

function put(rel: string, value: unknown) {
  store.set(rel, JSON.stringify(value, null, 2));
}

function run(text: string, bold = false, italic = false): TextRun {
  return { text, bold, italic };
}

function card(partial: Pick<Card, "id" | "name" | "typeId" | "blocks"> & Partial<Card>): Card {
  return {
    folderId: null,
    domainId: null,
    classId: null,
    tierId: null,
    bannerNumber: null,
    stressCost: null,
    separatorTop: 430,
    bodyFontSize: 26,
    secondText: "",
    usageMarks: 0,
    weapon: null,
    armor: null,
    image: { file: null, scale: 1, offsetX: 0, offsetY: 0 },
    updatedAt: "2026-11-20T12:00:00.000Z",
    ...partial,
  };
}

function seedLibrary() {
  put("settings.json", defaultSettings());
  put("layout.json", defaultLayout());
  put("folders.json", {
    folders: [
      { id: "folder-mazo", name: "Mazo" },
      { id: "folder-archivo", name: "Archivo" },
    ],
  });
  put("fonts/index.json", { fonts: [] });
  for (const separator of seedSeparators()) put(`separators/${separator.id}.json`, separator);
  for (const type of seedTypes()) put(`card-types/${type.id}.json`, type);
  put("domains/dom-arcana.json", { id: "dom-arcana", name: "Arcana", color: "#6b3fa0", logoFile: "domain_arcana.svg", ink: "white" });
  put("domains/dom-valor.json", { id: "dom-valor", name: "Valor", color: "#b23a2f", logoFile: "domain_valor.svg", ink: "white" });
  put("classes/cls-hechicero.json", {
    id: "cls-hechicero",
    name: "Hechicero",
    primaryDomainId: "dom-arcana",
    secondaryDomainId: "dom-valor",
  });
  const cards = [
    card({
      id: "card-umbral",
      name: "El umbral",
      folderId: "folder-mazo",
      typeId: SEED_IDS.typeAncestry,
      blocks: [{ type: "feature", title: "Legado", body: [run("Un antepasado responde cuando pronuncias su nombre.")] }],
    }),
    card({
      id: "card-rayo",
      name: "Rayo de arcana",
      folderId: "folder-mazo",
      typeId: SEED_IDS.typeDomain,
      domainId: "dom-arcana",
      bannerNumber: 2,
      stressCost: 1,
      blocks: [
        { type: "feature", title: "Canalizar", body: [run("Gastas 1 de estrés y eliges un efecto."), run(" El alcance es cercano.", true)] },
        { type: "bullets", items: [[run("Una criatura queda marcada.")], [run("O apartas un peligro menor.", false, true)]] },
      ],
    }),
    card({
      id: "card-menor",
      name: "Hechizo menor",
      folderId: "folder-archivo",
      typeId: SEED_IDS.typeClass,
      classId: "cls-hechicero",
      bannerNumber: 1,
      blocks: [{ type: "feature", title: "Truco", body: [run("Un efecto breve y visible.")] }],
    }),
    card({
      id: "card-raices",
      name: "Raíces",
      typeId: SEED_IDS.typeCommunity,
      blocks: [{ type: "feature", title: "Hogar", body: [run("La comunidad te reconoce.")] }],
    }),
  ];
  for (const item of cards) put(`cards/${item.id}/card.json`, item);
}

function list(rel: string): string[] {
  const prefix = rel.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  const names = new Set<string>();
  for (const name of store.keys()) {
    if (!prefix) {
      const [head] = name.split("/");
      if (head) names.add(head);
      continue;
    }
    if (!name.startsWith(`${prefix}/`)) continue;
    const [head] = name.slice(prefix.length + 1).split("/");
    if (head) names.add(head);
  }
  return [...names].sort();
}

function installFetch() {
  const fetchMock: typeof fetch = async (input, init) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    fetched.push(`${init?.method ?? "GET"} ${href}`);
    const url = new URL(href, "http://localhost:1420/");
    const piece = url.pathname.match(/\/pieces\/([^?#]+)/);
    if (piece) {
      const name = decodeURIComponent(piece[1]);
      const file = path.join(piecesDir, name);
      if (!fs.existsSync(file)) return new Response(`No está ${name}`, { status: 404 });
      return new Response(fs.readFileSync(file), { status: 200, headers: { "content-type": "image/svg+xml" } });
    }
    if (url.pathname === "/__gran/root") return Response.json({ root: libraryLabel });
    const rel = url.searchParams.get("rel") ?? "";
    if (url.pathname === "/__gran/list") return Response.json(list(rel));
    if (url.pathname === "/__gran/text") {
      if ((init?.method ?? "GET") === "PUT") {
        store.set(rel, await new Response(init?.body).text());
        return new Response(null, { status: 204 });
      }
      const text = store.get(rel);
      if (text === undefined) return new Response("No está", { status: 404 });
      return new Response(text, { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response(`Sin ruta ${url.pathname}`, { status: 404 });
  };
  globalThis.fetch = fetchMock;
  window.fetch = fetchMock;
}

function prettyHtml(html: string): string {
  const voids = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
  const tokens = html
    .replace(/<[^>]+>/g, (tag) => `\n${tag}\n`)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  let depth = 0;
  const lines: string[] = [];
  for (const line of tokens) {
    const closing = /^<\/[^>]+>$/.test(line);
    const opening = /^<([a-zA-Z0-9:-]+)/.exec(line);
    const name = opening?.[1]?.toLowerCase() ?? "";
    const selfClosing = /\/>$/.test(line) || (voids.has(name) && !closing);
    if (closing) depth = Math.max(0, depth - 1);
    lines.push(`${"  ".repeat(depth)}${line}`);
    if (opening && !closing && !selfClosing) depth += 1;
  }
  return lines.join("\n");
}

function measured(element: Element, axis: "width" | "height"): number {
  if (!(element instanceof HTMLElement)) return 0;
  const frame = element.classList.contains("scaled-frame");
  if (axis === "width") {
    if (frame) return element.classList.contains("contain") ? 480 : 220;
    if (element.classList.contains("box-editor")) return 420;
    return 0;
  }
  return frame && element.classList.contains("contain") ? 720 : 0;
}

function installDomShims() {
  const bbox = () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 });
  for (const key of ["SVGElement", "SVGGraphicsElement", "SVGSVGElement"] as const) {
    const ctor = window[key] as { prototype?: { getBBox?: () => unknown } } | undefined;
    if (ctor?.prototype) ctor.prototype.getBBox = bbox;
  }
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get() { return measured(this, "width"); } });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get() { return measured(this, "height"); } });
  class Observer {
    private callback: ResizeObserverCallback;
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
    }
    observe(target: Element) {
      this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {}
  }
  Object.assign(window, { ResizeObserver: Observer });
  if (typeof window.matchMedia !== "function") {
    window.matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() { return false; },
    });
  }
}

function readCss(file: string, seen = new Set<string>()): string {
  const abs = path.resolve(file);
  if (seen.has(abs)) return "";
  seen.add(abs);
  const dir = path.dirname(abs);
  return fs.readFileSync(abs, "utf8").replace(/@import\s+["']([^"']+)["'];?/g, (_match, rel: string) => readCss(path.resolve(dir, rel), seen));
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

async function waitFor(predicate: () => boolean, label: string) {
  const start = Date.now();
  while (Date.now() - start < 8000) {
    if (predicate()) return;
    await settle();
  }
  throw new Error(`${label}\n${document.body.textContent?.slice(0, 1500)}\n${fetched.slice(-12).join("\n")}`);
}

async function click(button: Element) {
  await act(async () => {
    if (button instanceof HTMLElement) button.click();
    else button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
  await settle();
}

function buttonByText(selector: string, label: string): HTMLButtonElement {
  const button = [...document.querySelectorAll(selector)].find((item) => item.textContent?.replace(/\s+/g, " ").trim() === label);
  if (!(button instanceof HTMLButtonElement)) throw new Error(`No está el botón ${label}`);
  return button;
}

function captureShell(): string {
  const shell = document.querySelector(".shell");
  if (!shell) throw new Error("No está el armazón de la interfaz");
  return prettyHtml(shell.outerHTML);
}

function page(views: Array<{ name: string; html: string }>): string {
  const css = readCss(cssPath);
  const sections = views
    .map((view, index) => `    <section class="snapshot-view${index === 0 ? " is-active" : ""}" data-view="${view.name}"${index === 0 ? "" : " hidden"}>\n${view.html}\n    </section>`)
    .join("\n");
  const tabs = views
    .map((view, index) => `    <button type="button" data-view="${view.name}" aria-pressed="${index === 0 ? "true" : "false"}">${view.name}</button>`)
    .join("\n");
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Gran Arcanum — interfaz</title>
  <style>
${css}
.snapshot-bar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0.55rem 0.8rem;
  background: #120f0c;
  border-bottom: 1px solid #3d362e;
}
.snapshot-bar button[aria-pressed="true"] { border-color: #fdec8d; }
.snapshot-view { display: none; height: calc(100vh - 3.4rem); }
.snapshot-view.is-active { display: block; }
.snapshot-view .shell { height: 100%; }
  </style>
</head>
<body>
  <!--
    Captura estática de la interfaz de Gran Arcanum.
    Cada sección es el HTML real de una pantalla, con una biblioteca de ejemplo.
    La barra superior y los botones cuyo texto es el nombre de una pantalla cambian de vista.
    El creador se abre desde una carta y también tiene pestaña en esta captura.
    Las imágenes pintadas de las piezas no están: el navegador de captura no dibuja canvas.
  -->
  <nav class="snapshot-bar" aria-label="Pantallas capturadas">
${tabs}
  </nav>
  <div class="snapshot-views">
${sections}
  </div>
  <script>
    const views = [...document.querySelectorAll(".snapshot-view")];
    const show = (name) => {
      for (const view of views) {
        const on = view.getAttribute("data-view") === name;
        view.classList.toggle("is-active", on);
        view.toggleAttribute("hidden", !on);
      }
      for (const button of document.querySelectorAll(".snapshot-bar button")) {
        button.setAttribute("aria-pressed", button.getAttribute("data-view") === name ? "true" : "false");
      }
    };
    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target.closest("button") : null;
      if (!target) return;
      if (target.closest(".snapshot-bar")) {
        show(target.getAttribute("data-view"));
        return;
      }
      if (target.closest("aside.nav")) {
        const name = (target.textContent || "").replace(/\\s+/g, " ").trim();
        if (views.some((view) => view.getAttribute("data-view") === name)) show(name);
        return;
      }
      const name = (target.textContent || "").replace(/\\s+/g, " ").trim();
      if (name === "Volver" || name === "Biblioteca") show("Biblioteca");
    });
  </script>
</body>
</html>
`;
}

describe("captura de la interfaz", () => {
  let root: Root | null = null;

  beforeAll(() => {
    installDomShims();
    seedLibrary();
    installFetch();
  });

  afterAll(async () => {
    if (!root) return;
    await act(async () => {
      root?.unmount();
    });
  });

  it("escribe interfaz.html con todas las pantallas", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root?.render(<App />);
    });

    await waitFor(() => document.body.textContent?.includes("Rayo de arcana") === true && document.querySelector(".logo-slot svg") !== null, "La biblioteca no llegó a pintarse");
    await click(document.querySelector('input[aria-label="Seleccionar Rayo de arcana"]') as Element);
    await waitFor(() => document.body.textContent?.includes("1 seleccionada") === true, "No apareció la barra de selección");
    const views: Array<{ name: string; html: string }> = [{ name: "Biblioteca", html: captureShell() }];

    await click(document.querySelector('[aria-label="Abrir Rayo de arcana"]') as Element);
    await waitFor(() => document.querySelector("h1")?.textContent === "Rayo de arcana" && document.body.textContent?.includes("Título") === true, "El creador no se abrió");
    views.push({ name: "Creador", html: captureShell() });

    const screens: Array<{ nav: string; heading: string; entity?: string; ready: string }> = [
      { nav: "Plantillas", heading: "Plantillas", entity: "Dominio", ready: "Forma" },
      { nav: "Dominios", heading: "Dominios", entity: "Arcana", ready: "Tinta del logo" },
      { nav: "Clases", heading: "Clases", entity: "Hechicero", ready: "Dominio primario" },
      { nav: "Configuración", heading: "Configuración", ready: "Grosor del filo metálico de banderas y coste" },
    ];

    for (const screen of screens) {
      await click(buttonByText("aside.nav button", screen.nav));
      await waitFor(() => document.querySelector("h1")?.textContent === screen.heading, `No se abrió ${screen.nav}`);
      if (screen.entity) {
        await click(buttonByText(".seal-list button", screen.entity));
        await waitFor(() => {
          const named = document.querySelector<HTMLInputElement>(".rules-form input");
          return named?.value === screen.entity && document.body.textContent?.includes(screen.ready) === true;
        }, `No se editó ${screen.entity}`);
      } else {
        await waitFor(() => document.body.textContent?.includes(screen.ready) === true, `No cargó ${screen.nav}`);
      }
      views.push({ name: screen.nav, html: captureShell() });
    }

    fs.writeFileSync(outPath, page(views), "utf8");
    const written = fs.readFileSync(outPath, "utf8");
    expect(fs.statSync(outPath).size).toBeGreaterThan(20_000);
    expect(written).toContain("data-view=\"Creador\"");
    expect(written).toContain("data-view=\"Plantillas\"");
    expect(written).toContain("--oak");
  }, 30_000);
});
