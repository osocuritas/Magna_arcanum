import { ownedCards, sortedAdventurers } from "../../model/adventurer.ts";
import type { Adventurer } from "../../model/types.ts";
import { useLibrary } from "../../library/LibraryContext.tsx";
import { portraitRel } from "../../library/repository.ts";
import { IconButton } from "../../ui/IconButton.tsx";
import { Panel } from "../../ui/Panel.tsx";
import { PortraitPlate } from "./PortraitFrame.tsx";

interface DraftView {
  adventurer: Adventurer;
  portrait: string | null;
  isNew: boolean;
}

interface AdventurerRailProps {
  draft: DraftView | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
}

function cardCount(count: number): string {
  if (count === 0) return "Sin cartas";
  if (count === 1) return "1 carta";
  return `${count} cartas`;
}

export function AdventurerRail({ draft, selectedId, onSelect, onCreate }: AdventurerRailProps) {
  const library = useLibrary();
  const saved = sortedAdventurers(library.snapshot.adventurers);
  const rows = [
    ...(draft?.isNew ? [draft.adventurer] : []),
    ...saved.map((item) => (draft && !draft.isNew && item.id === draft.adventurer.id ? draft.adventurer : item)),
  ];

  const imageFor = (item: Adventurer): string | null => {
    if (draft && item.id === draft.adventurer.id) return draft.portrait;
    const rel = portraitRel(item);
    return rel ? library.blobs[rel] ?? null : null;
  };

  return (
    <Panel className="library-rail adventurers-rail">
      <div className="folder-head">
        <h2>Registro de aventureros</h2>
        <IconButton label="Nuevo aventurero" onClick={onCreate}>
          <span aria-hidden="true">+</span>
        </IconButton>
      </div>
      <ul className="folder-list">
        {rows.map((item) => {
          const shown = draft && item.id === draft.adventurer.id ? draft.adventurer : item;
          const count = ownedCards(shown, library.snapshot.cards).length;
          const label = shown.name.trim() || "Sin nombre";
          return (
            <li key={item.id}>
              <button
                type="button"
                className={item.id === selectedId ? "folder-main active" : "folder-main"}
                aria-current={item.id === selectedId ? "true" : undefined}
                onClick={() => onSelect(item.id)}
              >
                <PortraitPlate name={label} imageUrl={imageFor(shown)} portrait={shown.portrait} variant="mini" />
                <span className="folder-name">{label}</span>
                <span className="folder-count">{cardCount(count)}</span>
              </button>
            </li>
          );
        })}
        {rows.length === 0 && <li className="muted">Todavía no hay aventureros.</li>}
      </ul>
    </Panel>
  );
}
