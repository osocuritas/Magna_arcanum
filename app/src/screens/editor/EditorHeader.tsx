import { Button } from "../../ui/Button.tsx";
import { Icon } from "../../ui/icons.tsx";
import { IconButton } from "../../ui/IconButton.tsx";
import { Menu } from "../../ui/Menu.tsx";
import { SaveSeal } from "../../ui/SaveSeal.tsx";

interface EditorHeaderProps {
  title: string;
  folderName: string | null;
  dirty: boolean;
  saving: boolean;
  canPrev: boolean;
  canNext: boolean;
  editing: boolean;
  onToggleEdit: () => void;
  onLibrary: () => void;
  onFolder: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSave: () => void;
  onDuplicate: () => void;
  onExport: () => void;
  onDelete: () => void;
}

export function EditorHeader({ title, folderName, dirty, saving, canPrev, canNext, editing, onToggleEdit, onLibrary, onFolder, onPrev, onNext, onSave, onDuplicate, onExport, onDelete }: EditorHeaderProps) {
  return (
    <header className="screen-head">
      <nav className="crumbs" aria-label="Ruta">
        <button type="button" onClick={onLibrary}>Biblioteca</button>
        <span aria-hidden="true">›</span>
        {folderName && (
          <>
            <button type="button" onClick={onFolder}>{folderName}</button>
            <span aria-hidden="true">›</span>
          </>
        )}
        <h1>{title.trim() || "Sin título"}</h1>
      </nav>
      <IconButton label="Carta anterior" shortcut="Alt+←" disabled={!canPrev} onClick={onPrev}>
        <Icon name="prev" />
      </IconButton>
      <IconButton label="Carta siguiente" shortcut="Alt+→" disabled={!canNext} onClick={onNext}>
        <Icon name="next" />
      </IconButton>
      <Button variant="secondary" onClick={onToggleEdit}>{editing ? "Listo" : "Editar"}</Button>
      <SaveSeal dirty={dirty} pending={saving} onSave={onSave} />
      <Menu
        ariaLabel="Más acciones"
        variant="ghost"
        align="end"
        label={<Icon name="more" />}
        items={[
          { id: "duplicate", label: "Duplicar", shortcut: "Ctrl+D", onSelect: onDuplicate },
          { id: "export", label: "Exportar PNG", onSelect: onExport },
          { id: "delete", label: "Borrar", shortcut: editing ? "Supr" : undefined, danger: true, onSelect: onDelete },
        ]}
      />
    </header>
  );
}
