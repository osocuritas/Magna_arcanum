import { useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { cardImageRel } from "../../library/repository.ts";
import type { Card, LibrarySnapshot } from "../../model/types.ts";
import { CardFace } from "../../render/CardFace.tsx";
import { ScaledFrame } from "../../render/ScaledFrame.tsx";
import { surfaceClick } from "../selection.ts";
import { Icon } from "../../ui/icons.tsx";
import type { IconName } from "../../ui/iconData.ts";

interface ThumbCardProps {
  card: Card;
  library: LibrarySnapshot;
  blobs: Record<string, string>;
  fontFamily: string;
  typeName: string;
  meta: string;
  icon: IconName;
  glow: string | null;
  selected: boolean;
  drafted: boolean;
  selecting: boolean;
  onOpen: () => void;
  onSelect: (mod: { toggle: boolean; range: boolean }) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

export function ThumbCard({ card, library, blobs, fontFamily, typeName, meta, icon, glow, selected, drafted, selecting, onOpen, onSelect, onDragStart, onDragEnd }: ThumbCardProps) {
  const rel = cardImageRel(card);
  const dragged = useRef(false);
  const faceLabel = selecting
    ? (selected ? `Quitar selección de ${card.name}` : `Seleccionar ${card.name}`)
    : `Abrir ${card.name}`;

  const activate = (mod: { toggle: boolean; range: boolean }) => {
    if (dragged.current) return;
    const action = surfaceClick(selecting, mod);
    if (action === "open") onOpen();
    else onSelect(action);
  };

  const onSurfaceClick = (event: ReactMouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest(".thumb-seal")) return;
    const modified = event.shiftKey || event.ctrlKey || event.metaKey;
    const onFace = !!event.target.closest(".thumb-button");
    if (!selecting && !modified && !onFace) return;
    activate({ toggle: event.ctrlKey || event.metaKey, range: event.shiftKey });
  };

  return (
    <article
      data-thumb={card.id}
      className={selected ? "thumb selected" : "thumb"}
      style={{ ["--glow" as string]: glow ?? "transparent" }}
      draggable
      onClick={onSurfaceClick}
      onPointerDown={(event: ReactPointerEvent<HTMLElement>) => {
        const fromSeal = event.target instanceof Element && !!event.target.closest(".thumb-seal");
        event.currentTarget.draggable = !fromSeal;
      }}
      onDragStart={(event) => {
        dragged.current = true;
        onDragStart();
        event.dataTransfer.setData("text/plain", card.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => {
        onDragEnd();
        window.setTimeout(() => { dragged.current = false; }, 0);
      }}
    >
      <label
        className="thumb-seal"
        onClick={(event) => {
          if (!event.shiftKey) return;
          event.preventDefault();
          onSelect({ toggle: false, range: true });
        }}
      >
        <input
          className="visually-hidden"
          type="checkbox"
          checked={selected}
          aria-label={`Seleccionar ${card.name}`}
          onClick={(event) => event.stopPropagation()}
          onChange={() => onSelect({ toggle: true, range: false })}
        />
        <Wax />
      </label>
      {drafted && <i className="thumb-draft" title="Tiene un borrador" />}
      <div
        role="button"
        tabIndex={0}
        className="thumb-button"
        aria-label={faceLabel}
        aria-pressed={selecting ? selected : undefined}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          activate({ toggle: false, range: false });
        }}
      >
        <div aria-hidden="true">
          <ScaledFrame>
            <CardFace card={card} library={library} fontFamily={fontFamily} imageUrl={rel ? blobs[rel] ?? null : null} />
          </ScaledFrame>
        </div>
      </div>
      <div className="thumb-caption">
        <Icon name={icon} />
        <div className="thumb-copy">
          <strong>{card.name}</strong>
          <p className="thumb-meta">{meta || typeName}</p>
        </div>
      </div>
    </article>
  );
}

function Wax() {
  return (
    <svg viewBox="0 0 32 36" aria-hidden="true">
      <path d="M16 2c5.4 0 9 3.6 9 8.2 0 2.6-1.2 4.6-2.2 6.1-.5.8-.8 1.6-.6 2.4.4 1.4 2 1.9 2 3.6 0 1-2.1 2.1-3.8 1.9-1 2.1-2.2 3.8-4.4 3.8s-3.4-1.7-4.4-3.8c-1.7.2-3.8-.9-3.8-1.9 0-1.7 1.6-2.2 2-3.6.2-.8-.1-1.6-.6-2.4C8.2 14.8 7 12.8 7 10.2 7 5.6 10.6 2 16 2z" />
    </svg>
  );
}
