import { useCallback, useState } from "react";
import { isTauri, openLibraryDir } from "../library/tauri.ts";
import { CANVAS_H, CANVAS_W } from "../model/geometry.ts";
import { BUNDLED_FONTS, resolveFont } from "../fonts.ts";
import { classifyFontFiles, type FontRole } from "../fontFiles.ts";
import { useLibrary } from "../library/LibraryContext.tsx";
import { emptyBlocks } from "../model/defaults.ts";
import type { Card, CustomFont, Layout, TextBox } from "../model/types.ts";
import { CardFace } from "../render/CardFace.tsx";
import type { ZoneId } from "../render/zones.ts";
import { BoxEditor } from "../ui/BoxEditor.tsx";
import { Button } from "../ui/Button.tsx";
import { SaveSeal } from "../ui/SaveSeal.tsx";
import { CARD_METALS, ColorField } from "../ui/ColorField.tsx";
import { DropZone } from "../ui/DropZone.tsx";
import { Field, newId } from "../ui/Field.tsx";
import { ICON_CREDITS } from "../ui/iconData.ts";
import { Panel } from "../ui/Panel.tsx";
import { Section } from "../ui/Section.tsx";
import { Slider } from "../ui/Slider.tsx";
import { applySober, readSober } from "../ui/sober.ts";
import { TERMS } from "../ui/terms.ts";
import { ZoomInset } from "../ui/ZoomInset.tsx";
import { useShortcut } from "../ui/shortcuts.ts";
import { useLeaveGuard } from "./guard.tsx";

const ROLE_LABEL: Record<FontRole, string> = {
  regular: "Regular",
  bold: "Negrita",
  italic: "Cursiva",
  boldItalic: "Negrita cursiva",
};

function readOpen(id: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(`ga-section:${id}`);
    if (value === "1") return true;
    if (value === "0") return false;
  } catch {
    // La sección avanzada empieza cerrada.
  }
  return fallback;
}

export function SettingsScreen() {
  const library = useLibrary();
  const [settings, setSettings] = useState(library.snapshot.settings);
  const [layout, setLayout] = useState<Layout>(library.snapshot.layout);
  const [message, setMessage] = useState<string | null>(null);
  const [lens, setLens] = useState<ZoneId[] | null>(null);
  const [sober, setSober] = useState(readSober);
  const [slotsOpen, setSlotsOpen] = useState(() => readOpen("settings-slots", false));
  const [batch, setBatch] = useState<File[]>([]);
  const [roles, setRoles] = useState<Partial<Record<FontRole, string>>>({});
  const [family, setFamily] = useState("");
  const [ambiguous, setAmbiguous] = useState<string[]>([]);
  const dirty = JSON.stringify(settings) !== JSON.stringify(library.snapshot.settings) || JSON.stringify(layout) !== JSON.stringify(library.snapshot.layout);

  const save = useCallback(async () => {
    await library.saveSettings(settings);
    await library.saveLayout(layout);
    setMessage("Ajustes guardados.");
    return true;
  }, [layout, library, settings]);

  useLeaveGuard(dirty, save);
  useShortcut("ctrl+s", () => void save(), { allowInField: true });

  const previewFont = resolveFont(settings.fontFamilyId, library.snapshot.customFonts).family;
  const previewCard: Card = library.snapshot.cards[0] ?? {
    id: "preview",
    name: "Vista previa",
    folderId: null,
    typeId: library.snapshot.cardTypes.find((type) => type.identity === "domain")?.id ?? library.snapshot.cardTypes[0]?.id ?? "",
    domainId: library.snapshot.domains[0]?.id ?? null,
    classId: null,
    tierId: null,
    bannerNumber: 1,
    stressCost: 2,
    separatorTop: 430,
    bodyFontSize: settings.bodyDefaultPx,
    secondText: "",
    usageMarks: 0,
    weapon: null,
    armor: null,
    image: { file: null, scale: 1, offsetX: 0, offsetY: 0 },
    blocks: emptyBlocks(),
    updatedAt: "",
  };
  const previewLibrary = { ...library.snapshot, settings, layout };

  const takeFonts = (files: File[]) => {
    const fonts = files.filter((file) => /\.(ttf|otf)$/i.test(file.name));
    const guess = classifyFontFiles(fonts.map((file) => file.name));
    setBatch(fonts);
    setRoles(guess.roles);
    setFamily(guess.family);
    setAmbiguous(guess.ambiguous);
    setMessage(fonts.length === 0 ? "Ninguno de esos archivos es una fuente." : null);
  };

  const importChosen = async () => {
    const id = newId();
    const font: CustomFont = { id, name: family.trim(), files: {} };
    const payload: Array<{ rel: string; bytes: Uint8Array }> = [];
    for (const role of Object.keys(ROLE_LABEL) as FontRole[]) {
      const file = batch.find((item) => item.name === roles[role]);
      if (!file) continue;
      const ext = file.name.toLowerCase().endsWith(".otf") ? "otf" : "ttf";
      const rel = `fonts/${id}/${role}.${ext}`;
      font.files[role] = rel;
      payload.push({ rel, bytes: new Uint8Array(await file.arrayBuffer()) });
    }
    if (!font.files.regular) {
      setMessage("La fuente importada necesita al menos el archivo regular.");
      return;
    }
    await library.importFont(font, payload);
    const next = { ...settings, fontFamilyId: id };
    setSettings(next);
    await library.saveSettings(next);
    setBatch([]);
    setMessage("Fuente importada.");
  };

  const authors = [...new Set(ICON_CREDITS.map((icon) => icon.author))];

  return (
    <section className="screen">
      <header className="screen-head">
        <h1>Configuración</h1>
        <SaveSeal dirty={dirty} onSave={() => void save()} />
      </header>
      <div className="settings-layout">
        <Panel className="settings-form">
          <Section id="settings-look" title="Aspecto" defaultOpen>
            <div onMouseEnter={() => setLens(["border"])} onMouseLeave={() => setLens(null)}>
              <ColorField label="Metal de la carta" value={settings.gold} onChange={(gold) => setSettings({ ...settings, gold })} palette={CARD_METALS} metal />
            </div>
            <div onMouseEnter={() => setLens(["flag", "cost"])} onMouseLeave={() => setLens(null)}>
              <Slider label={`Grosor del ${TERMS.edge.label.toLocaleLowerCase("es")} de banderas y coste`} min={0} max={12} value={settings.borderPx} onChange={(borderPx) => setSettings({ ...settings, borderPx })} />
            </div>
            <div onMouseEnter={() => setLens(["secondText"])} onMouseLeave={() => setLens(null)}>
              <Slider label="Oscurecer el texto secundario" min={0} max={0.5} step={0.01} value={settings.darken} onChange={(darken) => setSettings({ ...settings, darken })} />
            </div>
          </Section>
          <Section id="settings-library" title="Biblioteca" hint="Dónde viven las cartas.">
            <p className="muted">{library.usingMemory ? "Esta sesión vive en memoria" : library.rootLabel}</p>
            <div className="row">
              <button
                type="button"
                className="btn btn-secondary"
                aria-disabled={!isTauri() || library.usingMemory}
                title={!isTauri() ? "Solo en la app de escritorio" : library.usingMemory ? "Esta sesión vive en memoria" : library.rootLabel}
                onClick={() => {
                  if (isTauri() && !library.usingMemory) void openLibraryDir();
                }}
              >
                Abrir carpeta
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                aria-disabled={!isTauri()}
                title={isTauri() ? "Elegir otra carpeta" : "Solo en la app de escritorio"}
                onClick={() => {
                  if (!isTauri()) return;
                  void import("@tauri-apps/plugin-dialog").then(async ({ open }) => {
                    const path = await open({ directory: true, title: "Abrir biblioteca" });
                    if (typeof path === "string") await library.openLibrary(path);
                  });
                }}
              >
                Cambiar biblioteca…
              </button>
            </div>
            {!isTauri() && <p className="muted">Solo en la app de escritorio</p>}
            {isTauri() && library.usingMemory && <p className="muted">Esta sesión vive en memoria</p>}
          </Section>
          <Section id="settings-sober" title="Interfaz" hint="Cuánta magia se ve mientras trabajas.">
            <label className="check-row">
              <input
                type="checkbox"
                checked={sober}
                onChange={(event) => {
                  setSober(event.target.checked);
                  applySober(event.target.checked);
                }}
              />
              Modo sobrio: apaga el círculo, la luz de vela, el brillo de las miniaturas y el giro de las cartas
            </label>
          </Section>
          <Section id="settings-fonts" title="Tipografías" defaultOpen>
            <Field label="Fuente de las cartas">
              <select value={settings.fontFamilyId} onChange={(event) => setSettings({ ...settings, fontFamilyId: event.target.value })}>
                {BUNDLED_FONTS.map((font) => <option key={font.id} value={font.id} style={{ fontFamily: font.family }}>{font.label}</option>)}
                {library.snapshot.customFonts.map((font) => <option key={font.id} value={font.id} style={{ fontFamily: `ga-${font.id}, ${previewFont}` }}>{font.name}</option>)}
              </select>
            </Field>
            {library.fontWarning && <p className="warning">{library.fontWarning}</p>}
            <DropZone label="Soltar fuentes" hint="Suelta a la vez los archivos regular, negrita y cursiva. Se reconocen por el nombre." accept=".ttf,.otf" multiple onFiles={takeFonts} />
            {batch.length > 0 && (
              <div className="font-review">
                <Field label="Nombre de la familia">
                  <input value={family} onChange={(event) => setFamily(event.target.value)} />
                </Field>
                {(Object.keys(ROLE_LABEL) as FontRole[]).map((role) => (
                  <label key={role} className="font-role">
                    <span>{ROLE_LABEL[role]}</span>
                    <select
                      value={roles[role] ?? ""}
                      onChange={(event) => setRoles({ ...roles, [role]: event.target.value || undefined })}
                    >
                      <option value="">Ninguno</option>
                      {batch.map((file) => <option key={file.name} value={file.name}>{file.name}</option>)}
                    </select>
                  </label>
                ))}
                {ambiguous.length > 0 && <p className="warning">No está claro el estilo de: {ambiguous.join(", ")}. Asígnale uno arriba.</p>}
                <Button variant="secondary" onClick={() => void importChosen()}>Importar fuente</Button>
              </div>
            )}
          </Section>
          <Section id="settings-slots" title={TERMS.slots.label} defaultOpen={false} open={slotsOpen} onOpenChange={setSlotsOpen}>
            <div onMouseEnter={() => setLens(["flag"])} onMouseLeave={() => setLens(null)}>
            <p className="muted">Avanzado. Arrastra los logos sobre la carta. Los números son el ajuste fino.</p>
            {(["logo1", "logo2"] as const).map((slot) => (
              <div key={slot}>
                <strong>{slot === "logo1" ? "Logo superior" : "Logo inferior"}</strong>
                <div className="grid-4">
                  {([
                    ["x", "Izquierda"],
                    ["y", "Arriba"],
                    ["w", "Ancho"],
                    ["h", "Alto"],
                  ] as const).map(([key, label]) => (
                    <Field key={key} label={label}>
                      <input
                        type="number"
                        value={layout[slot][key]}
                        onChange={(event) => setLayout({ ...layout, [slot]: { ...layout[slot], [key]: Number(event.target.value) } })}
                      />
                    </Field>
                  ))}
                </div>
              </div>
            ))}
            </div>
          </Section>
          <Section id="settings-credits" title="Créditos" defaultOpen={false}>
            <p>
              Iconos de <a href="https://game-icons.net">Game-icons.net</a> de {authors.join(", ")}, bajo licencia CC BY 3.0.
            </p>
            <ul className="credits">
              {ICON_CREDITS.map((icon) => (
                <li key={icon.name}>{icon.name} — {icon.author}</li>
              ))}
            </ul>
          </Section>
          {message && <p className="muted">{message}</p>}
        </Panel>
        <div className="settings-preview" onMouseLeave={() => setLens(null)}>
          <BoxEditor
            frame={{ w: CANVAS_W, h: CANVAS_H }}
            boxes={slotsOpen ? [
              { id: "logo1", label: "Superior", box: layout.logo1 },
              { id: "logo2", label: "Inferior", box: layout.logo2 },
            ] : []}
            onBox={(id, box: TextBox) => setLayout({ ...layout, [id]: box })}
          >
            {(scale) => (
              <div style={{ position: "relative", width: "100%", height: "100%" }}>
                <div style={{ position: "absolute", top: 0, left: 0, width: CANVAS_W, height: CANVAS_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                  <CardFace card={previewCard} library={previewLibrary} fontFamily={previewFont} imageUrl={null} highlight={lens} />
                </div>
              </div>
            )}
          </BoxEditor>
          {lens && (lens.includes("flag") || lens.includes("cost")) && (
            <ZoomInset>
              <CardFace card={previewCard} library={previewLibrary} fontFamily={previewFont} imageUrl={null} highlight={lens} />
            </ZoomInset>
          )}
        </div>
      </div>
    </section>
  );
}
