import { useMemo } from "react";
import { useDrafts } from "../../library/DraftsContext.tsx";
import { cardImageRel } from "../../library/repository.ts";
import type { Card, ClassIdentity, LibrarySnapshot } from "../../model/types.ts";
import { CardFace } from "../../render/CardFace.tsx";
import { ScaledFrame } from "../../render/ScaledFrame.tsx";
import { CardFan } from "../../ui/CardFan.tsx";
import { folderSequence } from "../libraryQuery.ts";

interface CardHandProps {
  card: Card;
  cards: Card[];
  classes: ClassIdentity[];
  library: LibrarySnapshot;
  blobs: Record<string, string>;
  fontFamily: string;
  onOpen: (id: string) => void;
}

const WINDOW = 9;

export function CardHand({ card, cards, classes, library, blobs, fontFamily, onOpen }: CardHandProps) {
  const drafts = useDrafts();
  const marked = useMemo(() => new Set(drafts.drafts.map((draft) => draft.id)), [drafts.drafts]);
  const sequence = useMemo(
    () => folderSequence(cards, classes, card.folderId, library.cardTypes, library.tiers),
    [card.folderId, cards, classes, library.cardTypes, library.tiers],
  );
  const index = sequence.indexOf(card.id);
  if (index < 0 || sequence.length < 2) return null;
  const start = Math.max(0, Math.min(index - Math.floor(WINDOW / 2), sequence.length - WINDOW));
  const ids = sequence.slice(start, start + WINDOW);
  const fan = ids.flatMap((id) => {
    const item = cards.find((entry) => entry.id === id);
    if (!item) return [];
    const rel = cardImageRel(item);
    return [{
      id,
      label: item.name,
      mark: marked.has(id),
      content: (
        <ScaledFrame>
          <CardFace card={item} library={library} fontFamily={fontFamily} imageUrl={rel ? blobs[rel] ?? null : null} />
        </ScaledFrame>
      ),
    }];
  });
  return <CardFan cards={fan} activeId={card.id} label="Cartas de la carpeta" onOpen={onOpen} />;
}
