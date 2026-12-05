import { useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useLibrary } from "../../library/LibraryContext.tsx";
import { cardImageRel } from "../../library/repository.ts";
import type { Folder } from "../../model/types.ts";
import { CardFace } from "../../render/CardFace.tsx";
import { ScaledFrame } from "../../render/ScaledFrame.tsx";
import { Icon } from "../../ui/icons.tsx";
import { IconButton } from "../../ui/IconButton.tsx";
import { Menu } from "../../ui/Menu.tsx";
import { newId } from "../../ui/Field.tsx";
import { Panel } from "../../ui/Panel.tsx";
import { useUndo } from "../../ui/Toast.tsx";
import { cardsInFolder, sortedFolders } from "../libraryQuery.ts";

export const FOLDER_COLORS = ["#8c3a3a", "#1f7a4d", "#1d4e89", "#6b3fa0", "#c4842a", "#5c4a33"];

export function folderColor(folder: Folder, index: number): string {
  return folder.color ?? FOLDER_COLORS[index % FOLDER_COLORS.length];
}

function nextColor(current: string | undefined, index: number): string {
  const list = FOLDER_COLORS;
  const start = list.indexOf(current ?? folderColor({ id: "", name: "" }, index));
  return list[(Math.max(0, start) + 1) % list.length];
}

interface DropProps {
  className?: string;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
}

interface FolderRailProps {
  folderId: string;
  counts: { all: number; none: number; byId: Record<string, number> };
  draftCount: number;
  watchDrop: (id: string) => DropProps;
  onFolderChange: (folderId: string) => void;
}

export function FolderRail({ folderId, counts, draftCount, watchDrop, onFolderChange }: FolderRailProps) {
  const library = useLibrary();
  const undo = useUndo();
  const folders = useMemo(() => sortedFolders(library.snapshot.folders), [library.snapshot.folders]);
  const [draftFolder, setDraftFolder] = useState<string | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const skipFolderBlur = useRef(false);
  const committingFolder = useRef(false);

  const commitFolder = () => {
    if (skipFolderBlur.current) {
      skipFolderBlur.current = false;
      return;
    }
    if (committingFolder.current) return;
    const name = (draftFolder ?? "").trim();
    if (!name) {
      setDraftFolder(null);
      setFolderError(null);
      return;
    }
    committingFolder.current = true;
    const color = FOLDER_COLORS[folders.length % FOLDER_COLORS.length];
    void library.saveFolder({ id: newId(), name, color }).then((problem) => {
      if (problem) {
        setFolderError(problem);
        return;
      }
      setDraftFolder(null);
      setFolderError(null);
    }).finally(() => {
      committingFolder.current = false;
    });
  };

  return (
    <Panel className="library-rail">
      <div className="folder-head">
        <h2>Mazos</h2>
        <IconButton label="Nueva carpeta" onClick={() => { setDraftFolder(""); setFolderError(null); }}>
          <span aria-hidden="true">+</span>
        </IconButton>
      </div>
      <ul className="folder-list">
        <li>
          <button type="button" className={folderId === "all" ? "folder-main active" : "folder-main"} onClick={() => onFolderChange("all")}>
            <span className="folder-name">Todas</span>
            <span className="folder-count">{counts.all}</span>
          </button>
        </li>
        <li {...watchDrop("none")}>
          <button type="button" className={folderId === "none" ? "folder-main active" : "folder-main"} onClick={() => onFolderChange("none")}>
            <span className="folder-name">Sin carpeta</span>
            <span className="folder-count">{counts.none}</span>
          </button>
        </li>
        <li>
          <button type="button" className={folderId === "drafts" ? "folder-main active" : "folder-main"} onClick={() => onFolderChange("drafts")}>
            <span className="folder-name">Borradores</span>
            <span className="folder-count">{draftCount}</span>
          </button>
        </li>
        {folders.map((folder, index) => (
          <FolderRow
            key={folder.id}
            folder={folder}
            color={folderColor(folder, index)}
            count={counts.byId[folder.id] ?? 0}
            active={folderId === folder.id}
            dropProps={watchDrop(folder.id)}
            onOpen={() => onFolderChange(folder.id)}
            onRename={(name) => library.saveFolder({ ...folder, name })}
            onColor={() => void library.saveFolder({ ...folder, color: nextColor(folder.color, index) })}
            onDelete={() => {
              void library.deleteFolder(folder.id).then((restore) => {
                if (folderId === folder.id) onFolderChange("all");
                if (restore) undo(`Carpeta «${folder.name}» borrada`, restore);
              });
            }}
          />
        ))}
        {draftFolder !== null && (
          <li>
            <input
              className="folder-rename"
              aria-label="Nombre de la carpeta"
              placeholder="Nombre"
              value={draftFolder}
              autoFocus
              onChange={(event) => { setDraftFolder(event.target.value); setFolderError(null); }}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitFolder();
                if (event.key === "Escape") {
                  event.preventDefault();
                  skipFolderBlur.current = true;
                  setDraftFolder(null);
                  setFolderError(null);
                }
              }}
              onBlur={commitFolder}
            />
          </li>
        )}
      </ul>
      {folderError && <p className="warning">{folderError}</p>}
    </Panel>
  );
}

function FolderRow({
  folder,
  color,
  count,
  active,
  dropProps,
  onOpen,
  onRename,
  onColor,
  onDelete,
}: {
  folder: Folder;
  color: string;
  count: number;
  active: boolean;
  dropProps: DropProps;
  onOpen: () => void;
  onRename: (name: string) => Promise<string | null>;
  onColor: () => void;
  onDelete: () => void;
}) {
  const library = useLibrary();
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(folder.name);
  const [error, setError] = useState<string | null>(null);
  const skipBlur = useRef(false);
  const cards = cardsInFolder(library.snapshot.cards, folder.id).slice(0, 3);

  const commit = () => {
    const next = draft.trim();
    if (next === folder.name) {
      setRenaming(false);
      setError(null);
      return;
    }
    void onRename(next).then((problem) => {
      if (problem) {
        setError(problem);
        return;
      }
      setRenaming(false);
      setError(null);
    });
  };

  let body: ReactNode;
  if (renaming) {
    body = (
      <input
        className="folder-rename"
        aria-label={`Nuevo nombre de ${folder.name}`}
        value={draft}
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => { setDraft(event.target.value); setError(null); }}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
          if (event.key === "Escape") {
            skipBlur.current = true;
            setDraft(folder.name);
            setError(null);
            setRenaming(false);
          }
        }}
        onBlur={() => {
          if (skipBlur.current) {
            skipBlur.current = false;
            return;
          }
          commit();
        }}
      />
    );
  } else {
    body = (
      <div className="folder-tools">
        <button type="button" className={active ? "folder-main active" : "folder-main"} style={{ boxShadow: `inset 3px 0 0 ${color}` }} onClick={onOpen}>
          <Deck cards={cards} />
          <span className="folder-name">{folder.name}</span>
          <span className="folder-count">{count}</span>
        </button>
        <Menu
          ariaLabel={`Acciones de ${folder.name}`}
          variant="ghost"
          align="end"
          label={<Icon name="more" />}
          items={[
            { id: "rename", label: "Renombrar", onSelect: () => { setDraft(folder.name); setRenaming(true); } },
            { id: "color", label: "Cambiar color", onSelect: onColor },
            { id: "delete", label: "Borrar", danger: true, onSelect: onDelete },
          ]}
        />
        {error && <p className="warning">{error}</p>}
      </div>
    );
  }

  return <li {...dropProps}>{body}</li>;
}

function Deck({ cards }: { cards: ReturnType<typeof useLibrary>["snapshot"]["cards"] }) {
  const library = useLibrary();
  if (cards.length === 0) return <span className="deck-stack is-empty" aria-hidden="true" />;
  return (
    <span className="deck-stack" aria-hidden="true">
      {cards.map((card) => {
        const rel = cardImageRel(card);
        return (
          <span key={card.id}>
            <ScaledFrame>
              <CardFace card={card} library={library.snapshot} fontFamily={library.fontFamily} imageUrl={rel ? library.blobs[rel] ?? null : null} />
            </ScaledFrame>
          </span>
        );
      })}
    </span>
  );
}
