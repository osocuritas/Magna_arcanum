import type { ReactNode } from "react";

export interface FanCard {
  id: string;
  label: string;
  mark?: boolean;
  content: ReactNode;
}

interface CardFanProps {
  cards: FanCard[];
  activeId?: string | null;
  label: string;
  onOpen: (id: string) => void;
}

export function CardFan({ cards, activeId, label, onOpen }: CardFanProps) {
  const center = (cards.length - 1) / 2;
  return (
    <div className="card-fan" role="list" aria-label={label}>
      {cards.map((card, index) => {
        const offset = index - center;
        const active = card.id === activeId;
        return (
          <button
            key={card.id}
            type="button"
            role="listitem"
            className={active ? "fan-card is-active" : "fan-card"}
            style={{ transform: `translateY(${active ? -16 : Math.abs(offset) * 3}px) rotate(${offset * 6}deg)`, zIndex: active ? 4 : 1 }}
            aria-current={active ? "true" : undefined}
            aria-label={card.label}
            onClick={() => onOpen(card.id)}
          >
            {card.mark && <i className="fan-draft" title="Tiene un borrador" />}
            {card.content}
          </button>
        );
      })}
    </div>
  );
}
