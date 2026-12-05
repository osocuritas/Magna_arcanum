interface SlashMenuProps {
  items: Array<{ id: string; label: string; hint?: string }>;
  active: number;
  onHover: (index: number) => void;
  onPick: (index: number) => void;
}

export function SlashMenu({ items, active, onHover, onPick }: SlashMenuProps) {
  if (items.length === 0) return null;
  return (
    <ul className="slash-menu" role="listbox">
      {items.map((item, index) => (
        <li key={item.id} role="none">
          <button
            type="button"
            role="option"
            aria-selected={index === active}
            className={index === active ? "is-on" : ""}
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onHover(index)}
            onClick={() => onPick(index)}
          >
            <span>{item.label}</span>
            {item.hint && <small>{item.hint}</small>}
          </button>
        </li>
      ))}
    </ul>
  );
}
