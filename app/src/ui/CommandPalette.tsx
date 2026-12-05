import { useState } from "react";
import { rankCommands } from "./commands.ts";
import { Dialog } from "./Dialog.tsx";

export interface PaletteCommand {
  id: string;
  group: string;
  label: string;
  run: () => void;
}

export function CommandPalette({ open, commands, onClose }: { open: boolean; commands: PaletteCommand[]; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery("");
      setIndex(0);
    }
  }
  const ranked = rankCommands(commands, query);

  const choose = (command: PaletteCommand | undefined) => {
    if (!command) return;
    onClose();
    command.run();
  };

  return (
    <Dialog open={open} title="¿Qué quieres conjurar?" onClose={onClose}>
      <input
        value={query}
        placeholder="Buscar una carta, una carpeta o un lugar"
        onChange={(event) => {
          setQuery(event.target.value);
          setIndex(0);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setIndex((current) => Math.min(ranked.length - 1, current + 1));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setIndex((current) => Math.max(0, current - 1));
          } else if (event.key === "Enter") {
            event.preventDefault();
            choose(ranked[index]);
          }
        }}
      />
      <ul className="command-list">
        {ranked.map((command, position) => {
          const head = position === 0 || ranked[position - 1]?.group !== command.group;
          return (
            <li key={command.id}>
              {head && <p className="command-group">{command.group}</p>}
              <button type="button" className={position === index ? "is-on" : ""} onMouseEnter={() => setIndex(position)} onClick={() => choose(command)}>
                {command.label}
              </button>
            </li>
          );
        })}
        {ranked.length === 0 && <li className="muted">Nada coincide.</li>}
      </ul>
    </Dialog>
  );
}
