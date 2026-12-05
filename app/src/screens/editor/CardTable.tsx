import { useEffect, type DragEvent, type RefObject } from "react";
import type { Card, LibrarySnapshot } from "../../model/types.ts";
import { CardFace } from "../../render/CardFace.tsx";
import { ScaledFrame } from "../../render/ScaledFrame.tsx";
import type { ZoneId } from "../../render/zones.ts";
import { Button } from "../../ui/Button.tsx";
import { Filigree, RuneCircle } from "../../ui/Ornament.tsx";

interface CardTableProps {
  card: Card;
  library: LibrarySnapshot;
  fontFamily: string;
  imageUrl: string | null;
  highlight: ZoneId | readonly ZoneId[] | null;
  warm: ZoneId | readonly ZoneId[] | null;
  overflow: boolean;
  hasImage: boolean;
  allowImage: boolean;
  editing: boolean;
  tableRef: RefObject<HTMLDivElement | null>;
  onZone: (zone: ZoneId) => void;
  onZoneHover: (zone: ZoneId | null) => void;
  onOverflow: (overflow: boolean) => void;
  onFillRatio: (ratio: number) => void;
  onFlagStep: (delta: number) => void;
  onImage: (image: Card["image"]) => void;
  onDropFile: (file: File) => void;
  onZoom: (factor: number) => void;
  onFit: () => void;
  onFillFrame: () => void;
  onShrink: () => void;
}

export function CardTable({ card, library, fontFamily, imageUrl, highlight, warm, overflow, hasImage, allowImage, editing, tableRef, onZone, onZoneHover, onOverflow, onFillRatio, onFlagStep, onImage, onDropFile, onZoom, onFit, onFillFrame, onShrink }: CardTableProps) {
  useEffect(() => {
    const node = tableRef.current;
    if (!node) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        node.style.setProperty("--shine-x", `${((event.clientX - rect.left) / rect.width) * 100}%`);
        node.style.setProperty("--shine-y", `${((event.clientY - rect.top) / rect.height) * 100}%`);
      });
    };
    node.addEventListener("pointermove", move);
    return () => {
      node.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, [tableRef]);

  const take = (event: DragEvent) => {
    const file = [...event.dataTransfer.files].find((item) => item.type.startsWith("image/"));
    if (!file) return;
    event.preventDefault();
    onDropFile(file);
  };
  return (
    <div
      className="card-table"
      ref={tableRef}
      onDragOver={(event) => {
        if (![...event.dataTransfer.types].includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = editing && allowImage ? "copy" : "none";
      }}
      onDrop={(event) => {
        event.preventDefault();
        if (editing && allowImage) take(event);
      }}
    >
      <RuneCircle />
      <Filigree />
      {overflow && (
        <div className="overflow-note">
          <span>El texto no cabe</span>
          {editing && <Button variant="ghost" onClick={onShrink}>Reducir</Button>}
        </div>
      )}
      <ScaledFrame contain tilt={!editing}>
        <CardFace
          card={card}
          library={library}
          fontFamily={fontFamily}
          imageUrl={imageUrl}
          interactive={editing}
          highlight={highlight}
          warm={warm}
          onZoneClick={editing ? onZone : undefined}
          onZoneHover={editing ? onZoneHover : undefined}
          onOverflow={onOverflow}
          onFill={onFillRatio}
          onFlagStep={editing ? onFlagStep : undefined}
          onImageChange={editing ? onImage : undefined}
        />
      </ScaledFrame>
      {editing && allowImage && <p className="frame-hint">Arrastra para encuadrar · rueda para zoom</p>}
      {editing && allowImage && <div className="table-tools">
        <Button variant="secondary" disabled={!hasImage} onClick={() => onZoom(1 / 1.08)}>−</Button>
        <Button variant="secondary" disabled={!hasImage} onClick={() => onZoom(1.08)}>+</Button>
        <Button variant="secondary" disabled={!hasImage} onClick={onFit}>Ajustar</Button>
        <Button variant="secondary" disabled={!hasImage} onClick={onFillFrame}>Rellenar</Button>
        <Button variant="ghost" disabled={!hasImage} onClick={onFillFrame}>Reiniciar</Button>
      </div>}
    </div>
  );
}
