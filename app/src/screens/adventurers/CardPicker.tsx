import { useMemo, useState } from "react";
import { cardImageRel } from "../../library/repository.ts";
import type { Card, LibrarySnapshot } from "../../model/types.ts";
import { CardFace } from "../../render/CardFace.tsx";
import { ScaledFrame } from "../../render/ScaledFrame.tsx";
import { Button } from "../../ui/Button.tsx";
import { Chip } from "../../ui/Chip.tsx";
import { Dialog } from "../../ui/Dialog.tsx";
import { Icon } from "../../ui/icons.tsx";
import { filterCards } from "../libraryQuery.ts";

interface CardPickerProps {
  open: boolean;
  cards: Card[];
  library: LibrarySnapshot;
  blobs: Record<string, string>;
  fontFamily: string;
  selectedIds: string[];
  onToggle: (id: string) => void;
  onClose: () => void;
}

export function CardPicker({ open, cards, library, blobs, fontFamily, selectedIds, onToggle, onClose }: CardPickerProps) {
  const [query, setQuery] = useState("");
  const [typeId, setTypeId] = useState<string | null>(null);
  const visible = useMemo(
    () => filterCards(cards, {
      folderId: "all",
      typeIds: typeId ? [typeId] : [],
      domainIds: [],
      classIds: [],
      tierIds: [],
      query,
      sort: "name",
    }, library.classes, library.cardTypes, library.tiers),
    [cards, library.cardTypes, library.classes, library.tiers, query, typeId],
  );
  const listed = cards.filter((card) => selectedIds.includes(card.id)).length;

  return (
    <Dialog open={open} title="Añadir cartas" onClose={onClose} wide>
      <label className="search">
        <Icon name="search" />
        <input placeholder="Buscar carta" aria-label="Buscar carta" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {library.cardTypes.length > 0 && (
        <div className="chip-row" role="group" aria-label="Tipo de carta">
          {library.cardTypes.map((type) => (
            <Chip key={type.id} pressed={typeId === type.id} label={type.name} onClick={() => setTypeId((current) => current === type.id ? null : type.id)} />
          ))}
        </div>
      )}
      {cards.length === 0 ? (
        <p className="muted">Todavía no hay cartas en la Biblioteca.</p>
      ) : visible.length === 0 ? (
        <p className="muted">No hay cartas con este filtro.</p>
      ) : (
        <div className="picker-grid">
          {visible.map((card) => {
            const rel = cardImageRel(card);
            const selected = selectedIds.includes(card.id);
            return (
              <button
                key={card.id}
                type="button"
                className={selected ? "picker-card is-on" : "picker-card"}
                aria-pressed={selected}
                onClick={() => onToggle(card.id)}
              >
                <span className="picker-mark"><Icon name="check" size={14} /></span>
                <ScaledFrame>
                  <CardFace card={card} library={library} fontFamily={fontFamily} imageUrl={rel ? blobs[rel] ?? null : null} />
                </ScaledFrame>
                <span>{card.name || "Sin título"}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="dialog-actions">
        <p className="muted picker-count">{listed === 0 ? "Ninguna carta en la lista" : listed === 1 ? "1 carta en la lista" : `${listed} cartas en la lista`}</p>
        <Button variant="primary" onClick={onClose}>Hecho</Button>
      </div>
    </Dialog>
  );
}
