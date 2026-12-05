import { cardImageRel } from "../../library/repository.ts";
import { useLibrary } from "../../library/LibraryContext.tsx";
import type { Card, LibrarySnapshot } from "../../model/types.ts";
import { CardFace } from "../../render/CardFace.tsx";
import { ScaledFrame } from "../../render/ScaledFrame.tsx";
import { CardFan } from "../../ui/CardFan.tsx";

export function UsageFan({ cards, library, label, onOpen }: { cards: Card[]; library: LibrarySnapshot; label: string; onOpen?: (id: string) => void }) {
  const live = useLibrary();
  if (cards.length === 0) return null;
  return (
    <CardFan
      label={label}
      cards={cards.map((card) => {
        const rel = cardImageRel(card);
        return {
          id: card.id,
          label: card.name,
          content: (
            <ScaledFrame>
              <CardFace card={card} library={library} fontFamily={live.fontFamily} imageUrl={rel ? live.blobs[rel] ?? null : null} />
            </ScaledFrame>
          ),
        };
      })}
      onOpen={(id) => onOpen?.(id)}
    />
  );
}
