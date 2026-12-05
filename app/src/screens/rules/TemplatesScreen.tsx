import { useCallback, useEffect, useMemo, useState } from "react";
import { useLibrary } from "../../library/LibraryContext.tsx";
import { plainTextBox, secondTextBox, normalizeSeparator } from "../../model/defaults.ts";
import { DEFAULT_HEADER_TOP, HEADER_TOP_MAX, frameHeight } from "../../model/geometry.ts";
import { countTypeUsage, otherTypesUsingSeparator, usageLabel } from "../../model/usage.ts";
import type { CardType, Separator, TextBox, TextMode, TypeTextMode } from "../../model/types.ts";
import { PLATE_FILES, SEPARATOR_SHAPES } from "../../pieces/catalog.ts";
import { usePieces } from "../../pieces/PieceStore.tsx";
import { CardFace } from "../../render/CardFace.tsx";
import { ScaledFrame } from "../../render/ScaledFrame.tsx";
import { BoxEditor } from "../../ui/BoxEditor.tsx";
import { Button } from "../../ui/Button.tsx";
import { ColorField } from "../../ui/ColorField.tsx";
import { Field, newId } from "../../ui/Field.tsx";
import { Icon } from "../../ui/icons.tsx";
import { LogoMark } from "../../ui/LogoMark.tsx";
import { Section } from "../../ui/Section.tsx";
import { Slider } from "../../ui/Slider.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { iconForShape, logoLabel, shapeLabel } from "../../ui/typeIcon.ts";
import { TERMS } from "../../ui/terms.ts";
import type { ZoneId } from "../../render/zones.ts";
import { useUndo } from "../../ui/Toast.tsx";
import { VisualPicker } from "../../ui/VisualPicker.tsx";
import { useLeaveGuard } from "../guard.tsx";
import { exampleCard, withDrafts } from "./previewLibrary.ts";
import { RulesLayout } from "./RulesLayout.tsx";

type Selection = { kind: "type" | "separator" | "new"; id: string };

const PLATE_LABELS: Record<string, string> = {
  "1 espacio domain_texto.svg": "Placa de dominio",
  "1 espacio class_texto.svg": "Placa de clase",
};

function blankSeparator(height: number): Separator {
  return {
    id: newId(),
    name: "",
    shapeFile: SEPARATOR_SHAPES[0],
    plateFile: null,
    clip: 0.5,
    textMode: "input",
    fixedText: "",
    textColor: "#1a1a1a",
    textBox: plainTextBox(height),
    secondText: null,
  };
}

function blankType(separatorId: string): CardType {
  return {
    id: newId(),
    name: "",
    separatorId,
    identity: "none",
    logoFile: null,
    showFlag: false,
    showCost: false,
    textMode: "inherit",
    fixedText: "",
    noImage: false,
    headerTop: DEFAULT_HEADER_TOP,
    usageMarks: false,
    profile: "none",
  };
}

export function TemplatesScreen({ onShowUsage }: { onShowUsage?: (typeId: string) => void }) {
  const library = useLibrary();
  const { pieces, paint } = usePieces();
  const undo = useUndo();
  const first = library.snapshot.cardTypes[0];
  const [selection, setSelection] = useState<Selection>(first ? { kind: "type", id: first.id } : { kind: "new", id: "new" });
  const [typeDraft, setTypeDraft] = useState<CardType | null>(null);
  const [sepDraft, setSepDraft] = useState<Separator | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState("");
  const [lit, setLit] = useState<ZoneId | null>(null);

  const key = `${selection.kind}:${selection.id}`;
  useEffect(() => {
    if (loaded === key) return;
    if (selection.kind === "separator") {
      const separator = library.snapshot.separators.find((item) => item.id === selection.id);
      if (!separator) return;
      setSepDraft(normalizeSeparator(separator));
      setTypeDraft(null);
      setLoaded(key);
      setMessage(null);
      return;
    }
    if (selection.kind === "type") {
      const type = library.snapshot.cardTypes.find((item) => item.id === selection.id);
      const separator = library.snapshot.separators.find((item) => item.id === type?.separatorId);
      if (!type || !separator) return;
      setTypeDraft(type);
      setSepDraft(normalizeSeparator(separator));
      setLoaded(key);
      setMessage(null);
      return;
    }
    const shape = pieces.get(SEPARATOR_SHAPES[0]);
    if (!shape) return;
    const separator = blankSeparator(frameHeight(shape.viewBox.w, shape.viewBox.h));
    setSepDraft(separator);
    setTypeDraft(blankType(separator.id));
    setLoaded(key);
    setMessage(null);
  }, [key, library.snapshot.cardTypes, library.snapshot.separators, loaded, pieces, selection.id, selection.kind]);

  useEffect(() => {
    let alive = true;
    const keep = { mode: "keep" as const, fill: "#d4ae57", secondary: "#d4ae57", borderPx: 0, gold: "#d4ae57" };
    void Promise.all([...SEPARATOR_SHAPES, ...PLATE_FILES].map(async (file) => [file, await paint(file, keep)] as const)).then((entries) => {
      if (!alive) return;
      const next: Record<string, string> = {};
      for (const [file, url] of entries) if (url) next[file] = url;
      setPreviews(next);
    });
    return () => {
      alive = false;
    };
  }, [paint]);

  const piece = sepDraft ? pieces.get(sepDraft.shapeFile) : undefined;
  const height = piece ? frameHeight(piece.viewBox.w, piece.viewBox.h) : 80;
  const others = typeDraft && sepDraft ? otherTypesUsingSeparator(library.snapshot.cardTypes, sepDraft.id, typeDraft.id) : [];
  const usage = typeDraft
    ? countTypeUsage(library.snapshot.cards, typeDraft.id)
    : sepDraft
      ? countTypeUsage(library.snapshot.cards, library.snapshot.cardTypes.find((item) => item.separatorId === sepDraft.id)?.id ?? "")
      : 0;

  const dirty = useMemo(() => {
    if (!sepDraft) return false;
    if (selection.kind === "new") return true;
    const savedSep = library.snapshot.separators.find((item) => item.id === sepDraft.id);
    const sepChanged = JSON.stringify(normalizeSeparator(sepDraft)) !== JSON.stringify(savedSep ? normalizeSeparator(savedSep) : null);
    if (!typeDraft) return sepChanged;
    const savedType = library.snapshot.cardTypes.find((item) => item.id === typeDraft.id);
    return sepChanged || JSON.stringify(typeDraft) !== JSON.stringify(savedType ?? null);
  }, [library.snapshot.cardTypes, library.snapshot.separators, selection.kind, sepDraft, typeDraft]);

  const save = useCallback(async () => {
    if (!sepDraft) return false;
    const separator = normalizeSeparator({ ...sepDraft, name: sepDraft.name.trim() || typeDraft?.name.trim() || "Separador", clip: Math.min(1, Math.max(0, sepDraft.clip)) });
    const sepProblem = await library.saveSeparator(separator);
    if (sepProblem) {
      setMessage(sepProblem);
      return false;
    }
    if (typeDraft) {
      const typeProblem = await library.saveType({ ...typeDraft, name: typeDraft.name.trim(), separatorId: separator.id });
      if (typeProblem) {
        setMessage(typeProblem);
        return false;
      }
      setTypeDraft({ ...typeDraft, separatorId: separator.id });
    }
    setSepDraft(separator);
    setMessage(null);
    if (selection.kind === "new" && typeDraft) setSelection({ kind: "type", id: typeDraft.id });
    return true;
  }, [library, selection.kind, sepDraft, typeDraft]);

  useLeaveGuard(dirty, save);
  useShortcut("ctrl+s", () => void save(), { allowInField: true });

  const remove = async () => {
    if (selection.kind === "new") {
      setSelection(library.snapshot.cardTypes[0] ? { kind: "type", id: library.snapshot.cardTypes[0].id } : { kind: "new", id: crypto.randomUUID() });
      setLoaded("");
      return;
    }
    if (selection.kind === "separator" && sepDraft) {
      const restore = await library.deleteSeparator(sepDraft.id);
      setSelection(library.snapshot.cardTypes[0] ? { kind: "type", id: library.snapshot.cardTypes[0].id } : { kind: "new", id: "new" });
      setLoaded("");
      if (restore) undo("Separador borrado", restore);
      return;
    }
    if (!typeDraft || !sepDraft) return;
    const restoreType = await library.deleteType(typeDraft.id);
    const stillUsed = library.snapshot.cardTypes.some((item) => item.id !== typeDraft.id && item.separatorId === sepDraft.id);
    const restoreSep = stillUsed ? null : await library.deleteSeparator(sepDraft.id);
    setSelection(library.snapshot.cardTypes.find((item) => item.id !== typeDraft.id) ? { kind: "type", id: library.snapshot.cardTypes.find((item) => item.id !== typeDraft.id)!.id } : { kind: "new", id: "new" });
    setLoaded("");
    if (!restoreType && !restoreSep) return;
    const used = usage === 0 ? "Ninguna carta la usaba" : usage === 1 ? "La usaba 1 carta" : `La usaban ${usage} cartas`;
    undo(`Plantilla borrada. ${used}`, async () => {
      await restoreSep?.();
      await restoreType?.();
    });
  };

  const orphans = library.snapshot.separators.filter((separator) => !library.snapshot.cardTypes.some((type) => type.separatorId === separator.id));
  const previewLibrary = sepDraft ? withDrafts(library.snapshot, { type: typeDraft ?? undefined, separator: sepDraft }) : library.snapshot;
  const previewType = typeDraft ?? (sepDraft ? blankType(sepDraft.id) : null);
  const boxes = sepDraft
    ? [
        { id: "text", label: "Texto", box: sepDraft.textBox },
        ...(sepDraft.secondText ? [{ id: "second", label: TERMS.second.label, box: sepDraft.secondText.box }] : []),
      ]
    : [];

  const setBox = (id: string, box: TextBox) => {
    if (!sepDraft) return;
    if (id === "text") setSepDraft({ ...sepDraft, textBox: box });
    else if (sepDraft.secondText) setSepDraft({ ...sepDraft, secondText: { ...sepDraft.secondText, box } });
  };

  return (
    <RulesLayout
      title="Plantillas"
      lede="Una plantilla es el tipo de carta junto con su separador: la forma, la placa y dónde se escribe."
      createLabel="+ Nueva plantilla"
      onCreate={() => { setLoaded(""); setSelection({ kind: "new", id: crypto.randomUUID() }); }}
      usage={{
        label: usageLabel(selection.kind === "separator" ? 0 : usage),
        onOpen: typeDraft && usage > 0 ? () => onShowUsage?.(typeDraft.id) : undefined,
      }}
      dirty={dirty}
      message={message}
      onSave={() => void save()}
      onDelete={sepDraft ? () => void remove() : undefined}
      list={
        <>
          <ul className="seal-list">
            {library.snapshot.cardTypes.map((type) => {
              const shape = library.snapshot.separators.find((item) => item.id === type.separatorId)?.shapeFile;
              const active = selection.kind === "type" && selection.id === type.id;
              return (
                <li key={type.id}>
                  <button type="button" className={active ? "seal active" : "seal"} onClick={() => { setLoaded(""); setSelection({ kind: "type", id: type.id }); }}>
                    <Icon name={iconForShape(shape)} />
                    <span>{type.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {orphans.length > 0 && (
            <>
              <p className="orphan-label">Separadores sin plantilla</p>
              <ul className="seal-list">
                {orphans.map((separator) => (
                  <li key={separator.id}>
                    <button type="button" className={selection.kind === "separator" && selection.id === separator.id ? "seal active" : "seal"} onClick={() => { setLoaded(""); setSelection({ kind: "separator", id: separator.id }); }}>
                      <Icon name={iconForShape(separator.shapeFile)} />
                      <span>{separator.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      }
      form={sepDraft && (
        <>
          {typeDraft && (
            <>
              <Field label="Nombre">
                <input value={typeDraft.name} onChange={(event) => setTypeDraft({ ...typeDraft, name: event.target.value })} />
              </Field>
              <div className="row" role="radiogroup" aria-label="Identidad">
                {([
                  ["none", "Sin identidad"],
                  ["domain", "Dominio"],
                  ["class", "Clase"],
                  ["tier", "Tier"],
                ] as const).map(([identity, label]) => (
                  <button
                    key={identity}
                    type="button"
                    role="radio"
                    aria-checked={typeDraft.identity === identity}
                    className={typeDraft.identity === identity ? "btn btn-secondary is-on" : "btn btn-secondary"}
                    onClick={() => setTypeDraft({ ...typeDraft, identity })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {typeDraft.identity === "tier" ? (
                <VisualPicker
                  label="Logotipo"
                  value={typeDraft.logoFile ?? ""}
                  options={library.tierLogoChoices.map((file) => ({
                    id: file,
                    label: logoLabel(file),
                    preview: <LogoMark file={file} size={48} />,
                  }))}
                  onChange={(logoFile) => setTypeDraft({ ...typeDraft, logoFile })}
                />
              ) : (
                <label className="check">
                  <input type="checkbox" checked={typeDraft.showFlag} onChange={(event) => setTypeDraft({ ...typeDraft, showFlag: event.target.checked })} />
                  Mostrar bandera
                </label>
              )}
              <label className="check">
                <input type="checkbox" checked={typeDraft.showCost} onChange={(event) => setTypeDraft({ ...typeDraft, showCost: event.target.checked })} />
                Mostrar coste
              </label>
              <label className="check">
                <input type="checkbox" checked={typeDraft.noImage} onChange={(event) => setTypeDraft({ ...typeDraft, noImage: event.target.checked })} />
                Sin ilustración (separador arriba del todo)
              </label>
              {typeDraft.noImage && (
                <div onMouseEnter={() => setLit("separator")} onMouseLeave={() => setLit(null)}>
                  <Slider
                    label="Distancia al borde superior"
                    min={0}
                    max={HEADER_TOP_MAX}
                    value={typeDraft.headerTop}
                    onChange={(headerTop) => setTypeDraft({ ...typeDraft, headerTop })}
                  />
                </div>
              )}
              <label className="check">
                <input type="checkbox" checked={typeDraft.usageMarks} onChange={(event) => setTypeDraft({ ...typeDraft, usageMarks: event.target.checked })} />
                Marcadores de usos (diamantes)
              </label>
              <Field label={TERMS.plateText.label}>
                <select value={typeDraft.textMode} onChange={(event) => setTypeDraft({ ...typeDraft, textMode: event.target.value as TypeTextMode })}>
                  <option value="inherit">Usar el del separador</option>
                  <option value="input">Lo escribe cada carta</option>
                  <option value="fixed">Siempre el mismo texto</option>
                </select>
              </Field>
              {typeDraft.textMode === "fixed" && (
                <Field label="Texto fijo">
                  <input value={typeDraft.fixedText} onChange={(event) => setTypeDraft({ ...typeDraft, fixedText: event.target.value })} />
                </Field>
              )}
            </>
          )}
          {!typeDraft && (
            <Field label="Nombre">
              <input value={sepDraft.name} onChange={(event) => setSepDraft({ ...sepDraft, name: event.target.value })} />
            </Field>
          )}
          <VisualPicker
            label={TERMS.shape.label}
            onHover={(id) => setLit(id ? "separator" : null)}
            value={sepDraft.shapeFile}
            options={SEPARATOR_SHAPES.map((file) => ({ id: file, label: shapeLabel(file), preview: previews[file] ? <img src={previews[file]} alt="" /> : null }))}
            onChange={(shapeFile) => {
              const next = pieces.get(shapeFile);
              const nextHeight = next ? frameHeight(next.viewBox.w, next.viewBox.h) : height;
              setSepDraft({ ...sepDraft, shapeFile, textBox: sepDraft.plateFile ? sepDraft.textBox : plainTextBox(nextHeight) });
            }}
          />
          <VisualPicker
            label={TERMS.plate.label}
            onHover={(id) => setLit(id ? "plate" : null)}
            value={sepDraft.plateFile ?? ""}
            options={[
              { id: "", label: "Sin placa", preview: <span className="muted">—</span> },
              ...PLATE_FILES.map((file) => ({ id: file, label: PLATE_LABELS[file] ?? file, preview: previews[file] ? <img src={previews[file]} alt="" /> : null })),
            ]}
            onChange={(plateFile) => {
              if (!plateFile) {
                setSepDraft({ ...sepDraft, plateFile: null, textBox: plainTextBox(height) });
                return;
              }
              const plate = pieces.get(plateFile);
              const box = plate?.image ? { x: plate.image.x, y: plate.image.y, w: plate.image.w, h: plate.image.h } : sepDraft.textBox;
              setSepDraft({ ...sepDraft, plateFile, textBox: box });
            }}
          />
          <div onMouseEnter={() => setLit("plate")} onMouseLeave={() => setLit(null)}>
          <Field label={TERMS.plateText.label}>
            <select value={sepDraft.textMode} onChange={(event) => setSepDraft({ ...sepDraft, textMode: event.target.value as TextMode })}>
              <option value="input">Lo escribe cada carta</option>
              <option value="fixed">Siempre el mismo texto</option>
            </select>
          </Field>
          </div>
          {sepDraft.textMode === "fixed" && (
            <Field label="Texto fijo">
              <input value={sepDraft.fixedText} onChange={(event) => setSepDraft({ ...sepDraft, fixedText: event.target.value })} />
            </Field>
          )}
          <ColorField label="Color del texto cuando la carta no tiene dominio, clase ni tier" value={sepDraft.textColor} onChange={(textColor) => setSepDraft({ ...sepDraft, textColor })} />
          {sepDraft.secondText ? (
            <div onMouseEnter={() => setLit("secondText")} onMouseLeave={() => setLit(null)}>
              <Field label={TERMS.second.label}>
                <select value={sepDraft.secondText.mode} onChange={(event) => setSepDraft({ ...sepDraft, secondText: { ...sepDraft.secondText!, mode: event.target.value as TextMode } })}>
                  <option value="input">Lo escribe cada carta</option>
                  <option value="fixed">Siempre el mismo texto</option>
                </select>
              </Field>
              {sepDraft.secondText.mode === "fixed" && (
                <Field label={`Texto fijo del ${TERMS.second.label.toLocaleLowerCase("es")}`}>
                  <input value={sepDraft.secondText.fixedText} onChange={(event) => setSepDraft({ ...sepDraft, secondText: { ...sepDraft.secondText!, fixedText: event.target.value } })} />
                </Field>
              )}
              <Button variant="ghost" onClick={() => setSepDraft({ ...sepDraft, secondText: null })}>Quitar texto secundario</Button>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setSepDraft({ ...sepDraft, secondText: { mode: "input", fixedText: "", box: secondTextBox(sepDraft.textBox, height) } })}>Añadir texto secundario</Button>
          )}
          {others.length > 0 && (
            <div className="warning">
              <p>También lo usa: {others.map((item) => item.name).join(", ")}.</p>
              <Button variant="ghost" onClick={() => {
                if (!typeDraft) return;
                const copy: Separator = { ...sepDraft, id: newId(), name: `${sepDraft.name || typeDraft.name} propio`.trim() };
                setSepDraft(copy);
                setTypeDraft({ ...typeDraft, separatorId: copy.id });
              }}>Usar un separador propio</Button>
            </div>
          )}
          <BoxEditor
            frame={{ w: 742, h: height }}
            boxes={boxes}
            onBox={setBox}
            clip={typeDraft?.noImage ? undefined : sepDraft.clip}
            onClip={typeDraft?.noImage ? undefined : (clip) => setSepDraft({ ...sepDraft, clip })}
          >
            {() => previews[sepDraft.shapeFile] ? <img src={previews[sepDraft.shapeFile]} alt="" style={{ width: "100%", height: "100%", objectFit: "fill" }} /> : null}
          </BoxEditor>
          <Section id={`fine-${sepDraft.id}`} title="Ajuste fino" defaultOpen={false}>
            {!typeDraft?.noImage && (
              <div onMouseEnter={() => setLit("image")} onMouseLeave={() => setLit(null)}>
                <Field label={TERMS.clip.label}>
                  <input type="number" min="0" max="1" step="0.01" value={sepDraft.clip} onChange={(event) => setSepDraft({ ...sepDraft, clip: Number(event.target.value) })} />
                </Field>
              </div>
            )}
            <BoxNumbers label="Texto" box={sepDraft.textBox} onChange={(box) => setBox("text", box)} />
            {sepDraft.secondText && <BoxNumbers label={TERMS.second.label} box={sepDraft.secondText.box} onChange={(box) => setBox("second", box)} />}
          </Section>
        </>
      )}
      preview={previewType && sepDraft && (
        <ScaledFrame contain>
          <CardFace card={exampleCard(previewLibrary, previewType)} library={previewLibrary} fontFamily={library.fontFamily} imageUrl={null} highlight={lit} />
        </ScaledFrame>
      )}
    />
  );
}

function BoxNumbers({ label, box, onChange }: { label: string; box: TextBox; onChange: (box: TextBox) => void }) {
  const fields = [
    ["x", "Izquierda"],
    ["y", "Arriba"],
    ["w", "Ancho"],
    ["h", "Alto"],
  ] as const;
  return (
    <div className="grid-4">
      {fields.map(([key, name]) => (
        <Field key={key} label={`${label} · ${name}`}>
          <input type="number" value={box[key]} onChange={(event) => onChange({ ...box, [key]: Number(event.target.value) })} />
        </Field>
      ))}
    </div>
  );
}
