import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCardCapture } from "../export/useCardCapture.tsx";
import { useLibrary } from "../library/LibraryContext.tsx";
import { dataUrlToBytes } from "../library/repository.ts";
import { exportFiles, isTauri } from "../library/tauri.ts";
import { CANVAS_W, clampSeparatorTop, defaultSeparatorTop, fillFraming, fitFraming, frameHeight, separatorLimits, uniqueExportName, zoomImage } from "../model/geometry.ts";
import { resolveCard } from "../model/resolve.ts";
import { defaultArmorStats } from "../model/armor.ts";
import { defaultWeaponStats } from "../model/weapon.ts";
import { usePieces } from "../pieces/PieceStore.tsx";
import type { ZoneId } from "../render/zones.ts";
import { Panel } from "../ui/Panel.tsx";
import { Section } from "../ui/Section.tsx";
import { riseEmbers } from "../ui/embers.ts";
import { playMotion, reducedMotion } from "../ui/motion.ts";
import { useShortcut } from "../ui/shortcuts.ts";
import { useDomainTint } from "../ui/tint.tsx";
import { useToast, useUndo } from "../ui/Toast.tsx";
import { useLeaveGuard, useRequestLeave } from "./guard.tsx";
import { folderSequence } from "./libraryQuery.ts";
import { CardTable } from "./editor/CardTable.tsx";
import { EditorHeader } from "./editor/EditorHeader.tsx";
import { EssenceSection } from "./editor/EssenceSection.tsx";
import { ArmorSection } from "./editor/ArmorSection.tsx";
import { WeaponSection } from "./editor/WeaponSection.tsx";
import { FineTuneSection } from "./editor/FineTuneSection.tsx";
import { imageExt, readFile } from "./editor/files.ts";
import { IllustrationSection } from "./editor/IllustrationSection.tsx";
import { TextSection } from "./editor/TextSection.tsx";
import { CardHand } from "./editor/CardHand.tsx";
import { Vial } from "../ui/Vial.tsx";
import { useCardEditor } from "./editor/useCardEditor.ts";
import { fieldForZone, sectionForZone, zonesForField } from "./editor/zoneMap.ts";

interface EditorScreenProps {
  cardId: string | null;
  initialFolderId: string | null;
  typeId: string | null;
  onClose: (folderId?: string | null) => void;
  onOpenCard: (cardId: string) => void;
}

function fieldOf(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest("[data-field]")?.getAttribute("data-field") ?? null;
}

function focusField(field: string) {
  const node = document.querySelector<HTMLElement>(`[data-field="${field}"]`);
  if (!node) return;
  const control = node.matches("input, select, textarea, [contenteditable='true']")
    ? node
    : node.querySelector<HTMLElement>("button, input, select, textarea, [contenteditable='true']");
  control?.focus({ preventScroll: true });
  const pulse = node.closest<HTMLElement>(".field, .rich-field, .stepper, .slider") ?? node;
  pulse.classList.remove("field-pulse");
  void pulse.offsetWidth;
  pulse.classList.add("field-pulse");
  pulse.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
}

export function EditorScreen({ cardId, initialFolderId, typeId, onClose, onOpenCard }: EditorScreenProps) {
  const library = useLibrary();
  const { pieces } = usePieces();
  const undo = useUndo();
  const toast = useToast();
  const requestLeave = useRequestLeave();
  const capture = useCardCapture();
  const editor = useCardEditor({ cardId, initialFolderId, typeId });
  const card = editor.card;
  const imageDataUrl = editor.imageDataUrl;
  const [overflow, setOverflow] = useState(false);
  const [fillRatio, setFillRatio] = useState(0);
  const [shrinking, setShrinking] = useState(false);
  const [hot, setHot] = useState<ZoneId[]>([]);
  const [warm, setWarm] = useState<ZoneId[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [editingCard, setEditingCard] = useState(cardId);
  const [editing, setEditing] = useState(cardId === null);
  const [textOpen, setTextOpen] = useState(true);
  const [essenceOpen, setEssenceOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [fineOpen, setFineOpen] = useState(false);
  const [weaponOpen, setWeaponOpen] = useState(true);
  const [armorOpen, setArmorOpen] = useState(true);
  if (editingCard !== cardId) {
    setEditingCard(cardId);
    setEditing(cardId === null);
    setHot([]);
    setWarm([]);
  }

  const tableRef = useRef<HTMLDivElement>(null);
  const dealt = useRef(false);

  const save = useCallback(async () => {
    if (!card) return false;
    if (!card.name.trim()) {
      setMessage("La carta necesita un título.");
      return false;
    }
    const ok = await editor.save();
    if (!ok) return false;
    setMessage(null);
    const node = tableRef.current?.querySelector(".scaled-card");
    void playMotion(node instanceof HTMLElement ? node : null, "stamp");
    return true;
  }, [card, editor]);

  useLeaveGuard(false, save, editor.flush);

  useEffect(() => {
    if (!imageDataUrl) {
      setNatural(null);
      return;
    }
    const image = new Image();
    image.onload = () => setNatural({ w: image.naturalWidth, h: image.naturalHeight });
    image.src = imageDataUrl;
  }, [imageDataUrl]);

  const type = library.snapshot.cardTypes.find((item) => item.id === card?.typeId);
  const separator = library.snapshot.separators.find((item) => item.id === type?.separatorId);
  const piece = separator ? pieces.get(separator.shapeFile) : undefined;
  const height = piece ? frameHeight(piece.viewBox.w, piece.viewBox.h) : 57;
  const limits = separatorLimits(height, separator?.clip ?? 0.5);
  const resolved = card ? resolveCard(card, library.snapshot) : null;
  useDomainTint(resolved?.primary ?? null);

  const paint = useCallback((field: string | null, mode: "hot" | "warm") => {
    if (!field || !type || !separator) {
      if (mode === "warm") setWarm([]);
      return;
    }
    const zones = zonesForField(field, type, separator);
    if (mode === "hot") setHot(zones);
    else setWarm(zones);
  }, [separator, type]);

  useEffect(() => {
    if (cardId || dealt.current || !card) return;
    dealt.current = true;
    const node = tableRef.current?.querySelector(".scaled-card");
    void playMotion(node instanceof HTMLElement ? node : null, "deal");
  }, [card, cardId]);

  useEffect(() => {
    if (!shrinking || !card) return;
    if (!overflow || card.bodyFontSize <= 12) {
      setShrinking(false);
      return;
    }
    editor.update({ bodyFontSize: Math.max(12, card.bodyFontSize - 1) }, "body");
  }, [card, editor.update, overflow, shrinking]);

  const focusZone = useCallback((next: ZoneId) => {
    if (!type || !separator) return;
    if (next === "border") {
      setHot(["border"]);
      return;
    }
    const section = sectionForZone(next);
    if (section === "image") {
      if (!type.noImage) setImageOpen(true);
    }
    else if (section === "text") setTextOpen(true);
    else if (section === "fine") setFineOpen(true);
    else if (section === "weapon") setWeaponOpen(true);
    else if (section === "armor") setArmorOpen(true);
    else setEssenceOpen(true);
    const field = fieldForZone(next);
    setHot(field ? zonesForField(field, type, separator) : [next]);
    if (!field) return;
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => focusField(field)));
  }, [separator, type]);

  const hoverZone = useCallback((next: ZoneId | null) => {
    setWarm(next ? [next] : []);
    document.querySelectorAll(".is-linked").forEach((node) => node.classList.remove("is-linked"));
    if (!next) return;
    const field = fieldForZone(next);
    if (field) document.querySelector(`[data-field="${field}"]`)?.classList.add("is-linked");
  }, []);

  const sequence = useMemo(
    () => (card ? folderSequence(library.snapshot.cards, library.snapshot.classes, card.folderId, library.snapshot.cardTypes, library.snapshot.tiers) : []),
    [card, library.snapshot.cardTypes, library.snapshot.cards, library.snapshot.classes, library.snapshot.tiers],
  );
  const index = card ? sequence.indexOf(card.id) : -1;
  const prevId = index > 0 ? sequence[index - 1] : null;
  const nextId = index >= 0 && index < sequence.length - 1 ? sequence[index + 1] : null;
  const leave = (go: () => void) => {
    void editor.flush().then(() => requestLeave(go));
  };
  const go = (id: string | null) => {
    if (!id) return;
    leave(() => onOpenCard(id));
  };

  const remove = async () => {
    if (!card) return;
    const node = tableRef.current?.querySelector(".scaled-card");
    riseEmbers(node instanceof HTMLElement ? node : null);
    await playMotion(node instanceof HTMLElement ? node : null, "ash");
    const existed = library.snapshot.cards.some((item) => item.id === card.id);
    const restore = existed ? await library.deleteCard(card.id) : null;
    onClose(card.folderId);
    if (restore) undo("Carta borrada", restore);
  };

  const duplicate = async () => {
    if (!card) return;
    if (editor.dirty) {
      const ok = await save();
      if (!ok) return;
    }
    await library.duplicateCard(card.id);
    toast.show("Carta duplicada");
  };

  const exportPng = async () => {
    if (!card) return;
    try {
      const png = await capture.capture(card, imageDataUrl);
      const name = `${uniqueExportName(card.name, card.id, new Set())}.png`;
      const bytes = dataUrlToBytes(png);
      if (isTauri()) {
        const { open } = await import("@tauri-apps/plugin-dialog");
        const dir = await open({ directory: true, title: "Carpeta de exportación" });
        if (typeof dir === "string") await exportFiles(dir, [{ name, bytes: Array.from(bytes) }]);
      } else downloadBytes(bytes, name);
    } finally {
      capture.clear();
    }
  };

  const changeType = (nextTypeId: string) => {
    if (!card) return;
    const nextType = library.snapshot.cardTypes.find((item) => item.id === nextTypeId);
    const nextSeparator = library.snapshot.separators.find((item) => item.id === nextType?.separatorId);
    const nextPiece = nextSeparator ? pieces.get(nextSeparator.shapeFile) : undefined;
    const nextHeight = nextPiece ? frameHeight(nextPiece.viewBox.w, nextPiece.viewBox.h) : height;
    editor.update({
      typeId: nextTypeId,
      domainId: nextType?.identity === "domain" ? card.domainId : null,
      classId: nextType?.identity === "class" ? card.classId : null,
      tierId: nextType?.identity === "tier" ? card.tierId : null,
      separatorTop: clampSeparatorTop(card.separatorTop, nextHeight, nextSeparator?.clip ?? 0.5),
      weapon: nextType?.profile === "weapon" ? card.weapon ?? defaultWeaponStats() : card.weapon,
      armor: nextType?.profile === "armor" ? card.armor ?? defaultArmorStats() : card.armor,
    }, "type");
  };

  const setImageFile = (file: File) => {
    const ext = imageExt(file);
    void readFile(file).then((url) => editor.replaceImage(url, `image.${ext}`));
  };

  const clipY = (card?.separatorTop ?? 0) + (separator?.clip ?? 0.5) * height;
  const zoom = (factor: number) => {
    if (!card || !natural) return;
    const next = zoomImage(natural.w, natural.h, card.image, factor, CANVAS_W / 2, Math.max(1, clipY) / 2);
    editor.update({ image: { ...card.image, ...next } }, "image-frame");
  };
  const fit = () => {
    if (!card || !natural) return;
    editor.update({ image: { ...card.image, ...fitFraming(natural.w, natural.h, clipY) } }, "image-frame");
  };
  const fill = () => {
    if (!card) return;
    editor.update({ image: { ...card.image, ...fillFraming() } }, "image-frame");
  };

  useShortcut("ctrl+s", () => void save(), { allowInField: true, enabled: !!card });
  useShortcut("ctrl+z", () => editor.undo(), { allowInField: true, enabled: !!card && editing });
  useShortcut("ctrl+y", () => editor.redo(), { allowInField: true, enabled: !!card && editing });
  useShortcut("ctrl+shift+z", () => editor.redo(), { allowInField: true, enabled: !!card && editing });
  useShortcut("ctrl+d", () => void duplicate(), { enabled: !!card });
  useShortcut("delete", () => void remove(), { enabled: !!card && editing });
  useShortcut("escape", () => leave(() => onClose(card?.folderId)), { allowInField: true, enabled: !!card });
  useShortcut("alt+arrowleft", () => go(prevId), { allowInField: true, enabled: !!prevId });
  useShortcut("alt+arrowright", () => go(nextId), { allowInField: true, enabled: !!nextId });

  if (!card || !type || !separator) return <p>Preparando la carta…</p>;

  const folderName = card.folderId ? library.snapshot.folders.find((item) => item.id === card.folderId)?.name ?? null : null;
  return (
    <section className="screen editor">
      <EditorHeader
        title={card.name}
        folderName={folderName}
        dirty={editor.dirty}
        saving={editor.saving}
        canPrev={!!prevId}
        canNext={!!nextId}
        editing={editing}
        onToggleEdit={() => {
          setEditing((current) => !current);
          setHot([]);
          setWarm([]);
        }}
        onLibrary={() => leave(() => onClose())}
        onFolder={() => leave(() => onClose(card.folderId))}
        onPrev={() => go(prevId)}
        onNext={() => go(nextId)}
        onSave={() => void save()}
        onDuplicate={() => void duplicate()}
        onExport={() => void exportPng()}
        onDelete={() => void remove()}
      />
      <div className="editor-grid">
        <Panel className="editor-form">
          <div
            className="editor-fields"
            onFocusCapture={(event) => paint(fieldOf(event.target), "hot")}
            onMouseOver={(event) => paint(fieldOf(event.target), "warm")}
            onMouseLeave={() => setWarm([])}
            onBlurCapture={(event) => {
              const next = event.relatedTarget;
              if (next instanceof Node && (event.currentTarget.contains(next) || tableRef.current?.contains(next))) return;
              setHot([]);
            }}
          >
            <Section id="editor-text" title="Texto" aside={<Vial ratio={fillRatio} />} open={textOpen} locked={!editing} onOpenChange={setTextOpen}>
              <TextSection
                name={card.name}
                blocks={card.blocks}
                onName={(name) => editor.update({ name }, "heading")}
                onFocusName={() => paint("heading", "hot")}
                onChange={(blocks) => editor.update({ blocks }, "blocks")}
                onFocusBlock={(blockIndex) => paint(`block-${blockIndex}`, "hot")}
                onInsertAfter={(blockIndex, kind) => {
                  const block = kind === "feature"
                    ? { type: "feature" as const, title: "", body: [{ text: "", bold: false, italic: false }] }
                    : { type: "bullets" as const, items: [[{ text: "", bold: false, italic: false }]] };
                  const blocks = [...card.blocks];
                  blocks.splice(blockIndex + 1, 0, block);
                  editor.update({ blocks }, "blocks");
                }}
              />
            </Section>
            <Section id="editor-essence" title="Esencia" open={essenceOpen} locked={!editing} onOpenChange={setEssenceOpen}>
              <EssenceSection
                card={card}
                type={type}
                separator={separator}
                resolved={resolved}
                types={library.snapshot.cardTypes}
                separators={library.snapshot.separators}
                folders={library.snapshot.folders}
                domains={library.snapshot.domains}
                classes={library.snapshot.classes}
                tiers={library.snapshot.tiers}
                onType={changeType}
                onChange={editor.update}
                onFocusZone={(zone) => paint(zone, "hot")}
              />
            </Section>
            {type.profile === "weapon" && (
              <Section id="editor-weapon" title="Arma" open={weaponOpen} locked={!editing} onOpenChange={setWeaponOpen}>
                <WeaponSection
                  weapon={card.weapon ?? defaultWeaponStats()}
                  onChange={(weapon, key) => editor.update({ weapon }, key)}
                />
              </Section>
            )}
            {type.profile === "armor" && (
              <Section id="editor-armor" title="Armadura" open={armorOpen} locked={!editing} onOpenChange={setArmorOpen}>
                <ArmorSection
                  armor={card.armor ?? defaultArmorStats()}
                  onChange={(armor, key) => editor.update({ armor }, key)}
                />
              </Section>
            )}
            {!type.noImage && (
              <Section id="editor-image" title={card.image.file ? "Ilustración · con foto" : "Ilustración"} open={imageOpen} locked={!editing} onOpenChange={setImageOpen}>
                <IllustrationSection hasImage={!!imageDataUrl} onFile={setImageFile} onClear={() => editor.replaceImage(null, null)} />
              </Section>
            )}
            <Section id="editor-fine" title="Ajustes finos" open={fineOpen} locked={!editing} onOpenChange={setFineOpen} defaultOpen={false}>
              <FineTuneSection
                showSeparator={!type.noImage}
                separatorTop={card.separatorTop}
                separatorMin={limits.min}
                separatorMax={limits.max}
                fontSize={card.bodyFontSize}
                onSeparator={(separatorTop) => editor.update({ separatorTop }, "separator")}
                onResetSeparator={() => editor.update({ separatorTop: clampSeparatorTop(defaultSeparatorTop(separator.clip, height), height, separator.clip) }, "separator")}
                onFontSize={(bodyFontSize) => editor.update({ bodyFontSize }, "body")}
                onResetFont={() => editor.update({ bodyFontSize: library.snapshot.settings.bodyDefaultPx }, "body")}
              />
            </Section>
            {resolved && resolved.warnings.length > 0 && <p className="warning">{resolved.warnings.join(" ")}</p>}
            {message && <p className="warning">{message}</p>}
          </div>
        </Panel>
        <div className="editor-stage">
          <CardTable
            card={card}
            library={library.snapshot}
            fontFamily={library.fontFamily}
            imageUrl={imageDataUrl}
            highlight={hot}
            warm={warm}
            overflow={overflow}
            hasImage={!!imageDataUrl}
            allowImage={!type.noImage}
            editing={editing}
            tableRef={tableRef}
            onZone={focusZone}
            onZoneHover={hoverZone}
            onOverflow={setOverflow}
            onFillRatio={setFillRatio}
            onFlagStep={(delta) => {
              if (!type.showFlag || type.identity === "class" || type.identity === "tier") return;
              const current = card.bannerNumber ?? 0;
              const next = current + delta;
              editor.update({ bannerNumber: next < 1 ? null : Math.min(10, next) }, "flag");
            }}
            onImage={(image) => editor.update({ image }, "image-frame")}
            onDropFile={setImageFile}
            onZoom={zoom}
            onFit={fit}
            onFillFrame={fill}
            onShrink={() => setShrinking(true)}
          />
          <CardHand
            card={card}
            cards={library.snapshot.cards}
            classes={library.snapshot.classes}
            library={library.snapshot}
            blobs={library.blobs}
            fontFamily={library.fontFamily}
            onOpen={(id) => { if (id !== card.id) go(id); }}
          />
        </div>
      </div>
      {capture.host}
    </section>
  );
}

function downloadBytes(bytes: Uint8Array, name: string): void {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy.buffer], { type: "image/png" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
