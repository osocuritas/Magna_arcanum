import type { Folder } from "../../model/types.ts";
import { Icon } from "../../ui/icons.tsx";
import { IconButton } from "../../ui/IconButton.tsx";
import { Menu } from "../../ui/Menu.tsx";

interface SelectionDockProps {
  count: number;
  folders: Folder[];
  busy: boolean;
  canDiscard: boolean;
  onMove: (folderId: string | null) => void;
  onDuplicate: () => void;
  onExport: (kind: "png" | "pdf") => void;
  onDelete: () => void;
  onDiscard: () => void;
  onClear: () => void;
}

export function SelectionDock({ count, folders, busy, canDiscard, onMove, onDuplicate, onExport, onDelete, onDiscard, onClear }: SelectionDockProps) {
  return (
    <div className="selection-dock">
      <p>{count === 1 ? "1 seleccionada" : `${count} seleccionadas`}</p>
      <Menu
        ariaLabel="Mover a"
        drop="up"
        label={<Icon name="move" />}
        items={[
          { id: "none", label: "Sin carpeta", onSelect: () => onMove(null) },
          ...folders.map((folder) => ({ id: folder.id, label: folder.name, onSelect: () => onMove(folder.id) })),
        ]}
      />
      <IconButton label="Duplicar" title="Duplicar" onClick={onDuplicate}>
        <Icon name="duplicate" />
      </IconButton>
      <Menu
        ariaLabel={busy ? "Exportando" : "Exportar"}
        drop="up"
        label={<Icon name="export" />}
        items={[
          { id: "png", label: "PNG", disabled: busy, onSelect: () => onExport("png") },
          { id: "pdf", label: "PDF", disabled: busy, onSelect: () => onExport("pdf") },
        ]}
      />
      {canDiscard && (
        <IconButton label="Descartar borrador" title="Descartar borrador" onClick={onDiscard}>
          <Icon name="reset" />
        </IconButton>
      )}
      <IconButton label="Borrar" title="Borrar" variant="danger" onClick={onDelete}>
        <Icon name="trash" />
      </IconButton>
      <IconButton label="Quitar selección" title="Quitar selección" onClick={onClear}>
        <Icon name="close" />
      </IconButton>
    </div>
  );
}
