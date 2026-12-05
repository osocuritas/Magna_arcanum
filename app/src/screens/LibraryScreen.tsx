import { useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useCardCapture } from "../export/useCardCapture.tsx";
import { buildPdf } from "../export/pdf.ts";
import { useDrafts } from "../library/DraftsContext.tsx";
import { useLibrary } from "../library/LibraryContext.tsx";
import { dataUrlToBytes } from "../library/repository.ts";
import { exportFiles, isTauri } from "../library/tauri.ts";
import { uniqueExportName } from "../model/geometry.ts";
import { resolveCard } from "../model/resolve.ts";
import type { Card } from "../model/types.ts";
import { Button } from "../ui/Button.tsx";
import { Icon } from "../ui/icons.tsx";
import { flyTo } from "../ui/flyTo.ts";
import { riseEmbers } from "../ui/embers.ts";
import { playMotion } from "../ui/motion.ts";
import { useShortcut } from "../ui/shortcuts.ts";
import { useStoredNumber } from "../ui/stored.ts";
import { iconForShape } from "../ui/typeIcon.ts";
import { useUndo } from "../ui/Toast.tsx";
import { cardsInFolder, cardsToMove, filterCards, folderCounts, sortedFolders, typeCounts, visibleSelection, type CardSort } from "./libraryQuery.ts";
import { marqueeBox, marqueeHits, type Box } from "./marquee.ts";
import { selectAll, selectionClick, type SelectionState } from "./selection.ts";
import { FilterBar } from "./library/FilterBar.tsx";
import { FolderRail } from "./library/FolderRail.tsx";
import { SelectionDock } from "./library/SelectionDock.tsx";
import { ThumbCard } from "./library/ThumbCard.tsx";

interface LibraryScreenProps {
  folderId: string;
  onFolderChange: (folderId: string) => void;
  onOpen: (cardId: string) => void;
  onCreate: () => void;
  initialFocus?: { key: number; typeId?: string; domainId?: string; classId?: string; tierId?: string } | null;
}

function toggleId(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export function LibraryScreen({ folderId, onFolderChange, onOpen, onCreate, initialFocus = null }: LibraryScreenProps) {
  const library = useLibrary();
  const drafts = useDrafts();
  const undo = useUndo();
  const capture = useCardCapture();
  const searchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragMoved = useRef(false);
  const bandDrag = useRef<{ x: number; y: number; additive: boolean; base: string[] } | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [domainIds, setDomainIds] = useState<string[]>([]);
  const [classIds, setClassIds] = useState<string[]>([]);
  const [tierIds, setTierIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CardSort>("name");
  const [selection, setSelection] = useState<SelectionState>({ ids: [], anchor: null });
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [band, setBand] = useState<Box | null>(null);
  const [busy, setBusy] = useState(false);
  const [thumb, setThumb] = useStoredNumber("ga-thumb", 200, 140, 320);
  const [focusKey, setFocusKey] = useState<number | null>(null);
  if (initialFocus && initialFocus.key !== focusKey) {
    setFocusKey(initialFocus.key);
    setTypeId(initialFocus.typeId ?? null);
    setDomainIds(initialFocus.domainId ? [initialFocus.domainId] : []);
    setClassIds(initialFocus.classId ? [initialFocus.classId] : []);
    setTierIds(initialFocus.tierId ? [initialFocus.tierId] : []);
    setQuery("");
  }

  const draftCards = useMemo(() => drafts.drafts.map((draft) => draft.card), [drafts.drafts]);
  const blobs = useMemo(() => {
    const next = { ...library.blobs };
    for (const draft of drafts.drafts) {
      if (draft.image && draft.card.image.file) next[`cards/${draft.id}/${draft.card.image.file}`] = draft.image;
    }
    return next;
  }, [drafts.drafts, library.blobs]);
  const draftIds = useMemo(() => new Set(drafts.drafts.map((draft) => draft.id)), [drafts.drafts]);
  const counts = useMemo(() => folderCounts(library.snapshot.cards), [library.snapshot.cards]);
  const folders = useMemo(() => sortedFolders(library.snapshot.folders), [library.snapshot.folders]);
  const pool = folderId === "drafts" ? draftCards : library.snapshot.cards;
  const scoped = folderId === "drafts" ? draftCards : cardsInFolder(library.snapshot.cards, folderId);
  const typeCount = useMemo(() => typeCounts(scoped), [scoped]);
  const visible = useMemo(
    () => filterCards(pool, {
      folderId: folderId === "drafts" ? "all" : folderId,
      typeIds: typeId ? [typeId] : [],
      domainIds,
      classIds,
      tierIds,
      query,
      sort,
    }, library.snapshot.classes, library.snapshot.cardTypes, library.snapshot.tiers),
    [classIds, domainIds, folderId, library.snapshot.cardTypes, library.snapshot.classes, library.snapshot.tiers, pool, query, sort, tierIds, typeId],
  );
  const visibleIds = visible.map((card) => card.id);
  const marked = visibleSelection(selection.ids, visibleIds);
  const inFolder = folderId === "drafts" ? draftCards : cardsInFolder(library.snapshot.cards, folderId);

  const moveIds = (ids: string[], target: string | null) => {
    const moving = ids.filter((id) => library.snapshot.cards.find((card) => card.id === id)?.folderId !== target);
    if (moving.length === 0) return;
    void library.moveCards(moving, target).then(() => {
      setSelection((current) => ({ ...current, ids: current.ids.filter((id) => !moving.includes(id)) }));
    });
  };

  const dropOn = (target: string | null) => async (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDropTarget(null);
    const cardId = event.dataTransfer.getData("text/plain");
    if (!cardId) return;
    const from = document.querySelector(`[data-thumb="${cardId}"]`);
    if (from instanceof HTMLElement) await flyTo(from, event.currentTarget);
    moveIds(cardsToMove(cardId, marked), target);
  };

  const watchDrop = (id: string) => ({
    className: dropTarget === id ? "drop-target" : undefined,
    onDragOver: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      setDropTarget(id);
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      const next = event.relatedTarget;
      if (next instanceof Node && event.currentTarget.contains(next)) return;
      setDropTarget((current) => (current === id ? null : current));
    },
    onDrop: dropOn(id === "none" ? null : id),
  });

  const removeMarked = async () => {
    const ids = [...marked];
    const nodes = ids.map((id) => document.querySelector(`[data-thumb="${id}"]`));
    riseEmbers(nodes.find((node): node is HTMLElement => node instanceof HTMLElement) ?? null);
    await Promise.all(nodes.map((node) => playMotion(node instanceof HTMLElement ? node : null, "ash")));
    const restores: Array<() => Promise<void>> = [];
    for (const id of ids) {
      const restore = await library.deleteCard(id);
      if (restore) restores.push(restore);
      if (draftIds.has(id)) await drafts.discard(id);
    }
    setSelection((current) => ({ ...current, ids: current.ids.filter((id) => !ids.includes(id)) }));
    if (restores.length === 0) return;
    const message = ids.length === 1 ? "Carta borrada" : `${ids.length} cartas borradas`;
    undo(message, async () => {
      for (const restore of restores) await restore();
    });
  };

  const duplicateMarked = async () => {
    for (const id of marked) {
      if (library.snapshot.cards.some((card) => card.id === id)) await library.duplicateCard(id);
    }
  };

  const discardMarked = async () => {
    for (const id of marked) if (draftIds.has(id)) await drafts.discard(id);
    setSelection({ ids: [], anchor: null });
  };

  const exportMarked = async (kind: "png" | "pdf") => {
    const batch = visible.filter((card) => marked.includes(card.id) && library.snapshot.cards.some((item) => item.id === card.id));
    if (batch.length === 0) return;
    setBusy(true);
    try {
      const used = new Set<string>();
      const files: Array<{ name: string; bytes: Uint8Array }> = [];
      const pngs: string[] = [];
      for (const card of batch) {
        const image = imageOf(card, library.blobs);
        const png = await capture.capture(card, image);
        pngs.push(png);
        if (kind === "png") files.push({ name: `${uniqueExportName(card.name, card.id, used)}.png`, bytes: dataUrlToBytes(png) });
      }
      if (kind === "pdf") files.push({ name: "cartas.pdf", bytes: await buildPdf(pngs) });
      if (isTauri()) {
        const { open } = await import("@tauri-apps/plugin-dialog");
        const dir = await open({ directory: true, title: "Carpeta de exportación" });
        if (typeof dir === "string") await exportFiles(dir, files.map((file) => ({ name: file.name, bytes: Array.from(file.bytes) })));
      } else {
        for (const file of files) downloadBytes(file.bytes, file.name);
      }
    } finally {
      capture.clear();
      setBusy(false);
    }
  };

  const thumbs = () => [...(scrollRef.current?.querySelectorAll<HTMLElement>("[data-thumb]") ?? [])].flatMap((node) => {
    const id = node.getAttribute("data-thumb");
    if (!id) return [];
    const rect = node.getBoundingClientRect();
    return [{ id, box: { x: rect.left, y: rect.top, w: rect.width, h: rect.height } }];
  });

  const onBandDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest(".thumb, button, input, a, label")) return;
    bandDrag.current = { x: event.clientX, y: event.clientY, additive: event.ctrlKey || event.metaKey, base: selection.ids };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onBandMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = bandDrag.current;
    if (!drag) return;
    const box = marqueeBox(drag.x, drag.y, event.clientX, event.clientY);
    setBand(box);
    const hits = marqueeHits(box, thumbs());
    const ids = drag.additive ? [...new Set([...drag.base, ...hits])] : hits;
    setSelection({ ids, anchor: hits.at(-1) ?? drag.base[0] ?? null });
  };

  const onBandUp = () => {
    bandDrag.current = null;
    setBand(null);
  };

  useShortcut("/", () => searchRef.current?.focus());
  useShortcut("ctrl+a", () => setSelection(selectAll(visibleIds)));
  useShortcut("delete", () => void removeMarked(), { enabled: marked.length > 0 });
  useShortcut("ctrl+d", () => void duplicateMarked(), { enabled: marked.length > 0 });

  return (
    <section className="screen library">
      <header className="screen-head">
        <h1>Biblioteca</h1>
        <label className="search">
          <Icon name="search" />
          <input ref={searchRef} placeholder="Buscar" aria-label="Buscar por nombre" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="thumb-size muted">
          Tamaño
          <input type="range" min={140} max={320} value={thumb} aria-label="Tamaño de las miniaturas" onChange={(event) => setThumb(Number(event.target.value))} />
        </label>
        <Button variant="primary" shortcut="Ctrl+N" onClick={onCreate}>Nueva carta</Button>
      </header>
      {library.snapshot.domains.length === 0 && <p className="muted">Para cartas de dominio, clase o tier, crea antes sus identidades. Ancestro y comunidad ya se pueden hacer.</p>}
      <div className="library-layout">
        <FolderRail folderId={folderId} counts={counts} draftCount={drafts.drafts.length} watchDrop={watchDrop} onFolderChange={onFolderChange} />
        <div className="library-browser">
          <FilterBar
            types={library.snapshot.cardTypes}
            separators={library.snapshot.separators}
            domains={library.snapshot.domains}
            classes={library.snapshot.classes}
            tiers={library.snapshot.tiers}
            typeId={typeId}
            domainIds={domainIds}
            classIds={classIds}
            tierIds={tierIds}
            sort={sort}
            typeCount={typeCount}
            total={scoped.length}
            shown={visible.length}
            onType={setTypeId}
            onToggleDomain={(id) => setDomainIds((current) => toggleId(current, id))}
            onToggleClass={(id) => setClassIds((current) => toggleId(current, id))}
            onToggleTier={(id) => setTierIds((current) => toggleId(current, id))}
            onSort={setSort}
            onClear={() => { setTypeId(null); setDomainIds([]); setClassIds([]); setTierIds([]); }}
          />
          <div
            className="library-scroll"
            ref={scrollRef}
            onPointerDown={onBandDown}
            onPointerMove={onBandMove}
            onPointerUp={onBandUp}
          >
            {visible.length === 0 ? (
              <LibraryEmpty libraryEmpty={library.snapshot.cards.length === 0 && draftCards.length === 0} folderEmpty={inFolder.length === 0} folderId={folderId} onCreate={onCreate} />
            ) : (
              <div className={marked.length > 0 ? "card-grid has-selection" : "card-grid"} style={{ ["--thumb" as string]: `${thumb}px` }}>
                {visible.map((card) => {
                  const typeName = library.snapshot.cardTypes.find((type) => type.id === card.typeId)?.name ?? "Sin tipo";
                  const shape = library.snapshot.separators.find((item) => item.id === library.snapshot.cardTypes.find((type) => type.id === card.typeId)?.separatorId)?.shapeFile;
                  const place = card.folderId ? folders.find((folder) => folder.id === card.folderId)?.name ?? "Sin carpeta" : "Sin carpeta";
                  return (
                    <ThumbCard
                      key={card.id}
                      card={card}
                      library={library.snapshot}
                      blobs={blobs}
                      fontFamily={library.fontFamily}
                      typeName={typeName}
                      meta={folderId === "all" ? `${typeName} · ${place}` : typeName}
                      icon={iconForShape(shape)}
                      glow={resolveCard(card, library.snapshot).primary}
                      selected={marked.includes(card.id)}
                      drafted={draftIds.has(card.id)}
                      selecting={marked.length > 0}
                      onOpen={() => {
                        if (dragMoved.current) return;
                        onOpen(card.id);
                      }}
                      onSelect={(mod) => setSelection((current) => selectionClick(current, visibleIds, card.id, mod))}
                      onDragStart={() => { dragMoved.current = true; }}
                      onDragEnd={() => {
                        setDropTarget(null);
                        window.setTimeout(() => { dragMoved.current = false; }, 0);
                      }}
                    />
                  );
                })}
              </div>
            )}
            {band && band.w + band.h > 6 && (
              <div className="marquee" style={{ left: band.x, top: band.y, width: band.w, height: band.h }} />
            )}
          </div>
          {marked.length > 0 && (
            <SelectionDock
              count={marked.length}
              folders={folders}
              busy={busy}
              canDiscard={marked.some((id) => draftIds.has(id))}
              onMove={(target) => moveIds(marked, target)}
              onDuplicate={() => void duplicateMarked()}
              onExport={(kind) => void exportMarked(kind)}
              onDelete={() => void removeMarked()}
              onDiscard={() => void discardMarked()}
              onClear={() => setSelection({ ids: [], anchor: null })}
            />
          )}
        </div>
      </div>
      {capture.host}
    </section>
  );
}

function imageOf(card: Card, blobs: Record<string, string>): string | null {
  if (!card.image.file) return null;
  return blobs[`cards/${card.id}/${card.image.file}`] ?? null;
}

function LibraryEmpty({ libraryEmpty, folderEmpty, folderId, onCreate }: { libraryEmpty: boolean; folderEmpty: boolean; folderId: string; onCreate: () => void }) {
  if (libraryEmpty) {
    return (
      <div className="library-empty">
        <p>Todavía no hay cartas.</p>
        <Button variant="secondary" onClick={onCreate}>Nueva carta</Button>
      </div>
    );
  }
  if (folderEmpty) {
    const text = folderId === "none" ? "No hay cartas sin carpeta." : folderId === "drafts" ? "No hay borradores." : "Esta carpeta está vacía.";
    return (
      <div className="library-empty">
        <p>{text}</p>
        {folderId !== "drafts" && <Button variant="secondary" onClick={onCreate}>Nueva carta</Button>}
      </div>
    );
  }
  return <p className="muted">No hay cartas con este filtro.</p>;
}

function downloadBytes(bytes: Uint8Array, name: string): void {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy.buffer], { type: name.endsWith(".pdf") ? "application/pdf" : "image/png" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
