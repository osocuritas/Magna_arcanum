import { useCallback, useEffect, useRef, useState } from "react";
import {
  adventurerSignature,
  blankAdventurer,
  emptyPortrait,
  keptCardIds,
  ownedCards,
  sortedAdventurers,
  toggleCardId,
} from "../model/adventurer.ts";
import type { Adventurer, Card } from "../model/types.ts";
import { cardImageRel, portraitRel } from "../library/repository.ts";
import { useLibrary } from "../library/LibraryContext.tsx";
import { CardFace } from "../render/CardFace.tsx";
import { ScaledFrame } from "../render/ScaledFrame.tsx";
import { Button } from "../ui/Button.tsx";
import { Icon } from "../ui/icons.tsx";
import { Menu } from "../ui/Menu.tsx";
import { useShortcut } from "../ui/shortcuts.ts";
import { useTilt } from "../ui/useTilt.ts";
import { useUndo } from "../ui/Toast.tsx";
import { AdventurerRail } from "./adventurers/AdventurerRail.tsx";
import { CardPicker } from "./adventurers/CardPicker.tsx";
import { PortraitControls, PortraitPlate } from "./adventurers/PortraitFrame.tsx";
import { useLeaveGuard, useRequestLeave } from "./guard.tsx";

interface DraftState {
  adventurer: Adventurer;
  portrait: string | null;
  isNew: boolean;
}

interface AdventurersScreenProps {
  selectedId: string | null;
  jump: number;
  onSelected: (id: string) => void;
}

function toDraft(item: Adventurer, blobs: Record<string, string>, isNew = false): DraftState {
  const rel = portraitRel(item);
  return { adventurer: structuredClone(item), portrait: rel ? blobs[rel] ?? null : null, isNew };
}

function pickAdventurer(items: Adventurer[], selectedId: string | null): Adventurer | null {
  if (selectedId) {
    const found = items.find((item) => item.id === selectedId);
    if (found) return found;
  }
  return sortedAdventurers(items)[0] ?? null;
}

function imageOf(card: Card, blobs: Record<string, string>): string | null {
  const rel = cardImageRel(card);
  return rel ? blobs[rel] ?? null : null;
}

export function AdventurersScreen({ selectedId, jump, onSelected }: AdventurersScreenProps) {
  const library = useLibrary();
  const undo = useUndo();
  const requestLeave = useRequestLeave();
  const [seenJump, setSeenJump] = useState(jump);
  const [draft, setDraft] = useState<DraftState | null>(() => {
    const found = pickAdventurer(library.snapshot.adventurers, selectedId);
    return found ? toDraft(found, library.blobs) : null;
  });
  const [baseline, setBaseline] = useState(() => (draft ? adventurerSignature(draft.adventurer, draft.portrait) : ""));
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const returnTo = useRef<string | null>(null);
  const tilt = useTilt(!editing && draft !== null);

  const signature = draft ? adventurerSignature(draft.adventurer, draft.portrait) : "";
  const dirty = signature !== baseline;
  const savedId = draft && !draft.isNew ? draft.adventurer.id : null;

  useEffect(() => {
    if (savedId) onSelected(savedId);
  }, [onSelected, savedId]);

  const apply = (next: DraftState | null, edit: boolean) => {
    setDraft(next);
    setBaseline(next ? adventurerSignature(next.adventurer, next.portrait) : "");
    setEditing(edit);
    setMessage(null);
    setPicking(false);
  };

  if (jump !== seenJump) {
    setSeenJump(jump);
    if (selectedId) {
      const found = library.snapshot.adventurers.find((item) => item.id === selectedId);
      if (found) apply(toDraft(found, library.blobs), false);
    }
  }

  const load = (item: Adventurer) => apply(toDraft(item, library.blobs), false);

  const save = useCallback(async () => {
    if (!draft || saving) return !draft;
    const known = new Set(library.snapshot.cards.map((card) => card.id));
    const trimmed: Adventurer = {
      ...draft.adventurer,
      name: draft.adventurer.name.trim(),
      cardIds: keptCardIds(draft.adventurer.cardIds, known),
    };
    setSaving(true);
    try {
      const problem = await library.saveAdventurer(trimmed, draft.portrait);
      if (problem) {
        setMessage(problem);
        return false;
      }
      const next = { adventurer: trimmed, portrait: draft.portrait, isNew: false };
      setDraft(next);
      setBaseline(adventurerSignature(next.adventurer, next.portrait));
      setEditing(false);
      setMessage(null);
      setPicking(false);
      onSelected(trimmed.id);
      return true;
    } finally {
      setSaving(false);
    }
  }, [draft, library, onSelected, saving]);

  useLeaveGuard(dirty, save);
  useShortcut("ctrl+s", () => void save(), { allowInField: true, enabled: dirty && !saving });

  const show = (id: string) => {
    if (draft?.adventurer.id === id) return;
    requestLeave(() => {
      const found = library.snapshot.adventurers.find((item) => item.id === id);
      if (found) load(found);
    });
  };

  const create = () => {
    requestLeave(() => {
      if (draft && !draft.isNew) returnTo.current = draft.adventurer.id;
      apply({ adventurer: blankAdventurer(), portrait: null, isNew: true }, true);
    });
  };

  const cancel = () => {
    if (!draft || draft.isNew) {
      const fallback = pickAdventurer(library.snapshot.adventurers, returnTo.current);
      apply(fallback ? toDraft(fallback, library.blobs) : null, false);
      return;
    }
    const saved = library.snapshot.adventurers.find((item) => item.id === draft.adventurer.id);
    apply(saved ? toDraft(saved, library.blobs) : null, false);
  };

  const remove = async () => {
    if (!draft) return;
    if (draft.isNew) {
      cancel();
      return;
    }
    const name = draft.adventurer.name.trim() || "Sin nombre";
    const id = draft.adventurer.id;
    const restore = await library.deleteAdventurer(id);
    const fallback = sortedAdventurers(library.snapshot.adventurers.filter((item) => item.id !== id))[0] ?? null;
    apply(fallback ? toDraft(fallback, library.blobs) : null, false);
    if (restore) undo(`Aventurero «${name}» borrado`, restore);
  };

  const patch = (partial: Partial<Adventurer>) => {
    setDraft((current) => (current ? { ...current, adventurer: { ...current.adventurer, ...partial } } : current));
  };

  const takeImage = (url: string, fileName: string) => {
    setDraft((current) => current ? {
      ...current,
      portrait: url,
      adventurer: { ...current.adventurer, portrait: { file: fileName, scale: 1, offsetX: 0, offsetY: 0 } },
    } : current);
  };

  const clearImage = () => {
    setDraft((current) => current ? {
      ...current,
      portrait: null,
      adventurer: { ...current.adventurer, portrait: emptyPortrait() },
    } : current);
  };

  const owned = draft ? ownedCards(draft.adventurer, library.snapshot.cards) : [];
  const displayName = draft?.adventurer.name.trim() || "Sin nombre";

  return (
    <section className="screen adventurers">
      <header className="screen-head">
        <h1>Aventureros</h1>
      </header>
      <div className="adventurers-layout">
        <AdventurerRail draft={draft} selectedId={draft?.adventurer.id ?? null} onSelect={show} onCreate={create} />
        <div className="adventurers-main">
          {!draft && (
            <div className="adventurer-empty">
              <p>Todavía no hay aventureros.</p>
              <Button variant="secondary" onClick={create}>Nuevo aventurero</Button>
            </div>
          )}
          {draft && (
            <>
              <div className="hero-column">
                <div
                  className={tilt.canTilt ? "hero is-tilting" : "hero"}
                  ref={tilt.ref}
                  onPointerMove={tilt.onPointerMove}
                  onPointerLeave={tilt.onPointerLeave}
                >
                  <div className="hero-depth">
                    <PortraitPlate
                      name={displayName}
                      imageUrl={draft.portrait}
                      portrait={draft.adventurer.portrait}
                      editing={editing}
                      onPortrait={(portrait) => patch({ portrait })}
                      onImage={takeImage}
                    />
                    <div className="hero-name">
                      {editing ? (
                        <input
                          type="text"
                          aria-label="Nombre del aventurero"
                          placeholder="Nombre"
                          value={draft.adventurer.name}
                          onChange={(event) => patch({ name: event.target.value })}
                        />
                      ) : (
                        <h2>{displayName}</h2>
                      )}
                    </div>
                  </div>
                </div>
                {editing && (
                  <PortraitControls
                    imageUrl={draft.portrait}
                    portrait={draft.adventurer.portrait}
                    onPortrait={(portrait) => patch({ portrait })}
                    onImage={takeImage}
                    onClear={clearImage}
                  />
                )}
              </div>
              <div className="adventurer-cards">
                <div className="adventurer-cards-head">
                  <h2>Cartas ({owned.length})</h2>
                  <div className="row">
                    {editing ? (
                      <>
                        <Button variant="ghost" onClick={cancel}>Cancelar</Button>
                        <Button variant="primary" disabled={!dirty || saving} onClick={() => void save()}>Guardar</Button>
                      </>
                    ) : (
                      <Button onClick={() => setEditing(true)}>Editar</Button>
                    )}
                    {!draft.isNew && (
                      <Menu
                        ariaLabel="Más acciones del aventurero"
                        variant="ghost"
                        align="end"
                        label={<Icon name="more" />}
                        items={[{ id: "delete", label: "Borrar aventurero", danger: true, onSelect: () => void remove() }]}
                      />
                    )}
                  </div>
                </div>
                {message && <p className="warning">{message}</p>}
                {owned.length === 0 && !editing && <p className="muted">Pulsa Editar para añadir cartas.</p>}
                {(owned.length > 0 || editing) && (
                  <div className="adventurer-grid">
                    {owned.map((card) => (
                      <article key={card.id} className="adventurer-card">
                        <ScaledFrame tilt={!editing}>
                          <CardFace card={card} library={library.snapshot} fontFamily={library.fontFamily} imageUrl={imageOf(card, library.blobs)} />
                        </ScaledFrame>
                        <p title={card.name}>{card.name || "Sin título"}</p>
                        {editing && (
                          <Button variant="ghost" onClick={() => patch({ cardIds: toggleCardId(draft.adventurer.cardIds, card.id) })}>
                            Quitar de la lista
                          </Button>
                        )}
                      </article>
                    ))}
                    {editing && (
                      <button type="button" className="adventurer-add" onClick={() => setPicking(true)}>+ Añadir cartas</button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <CardPicker
        open={picking}
        cards={library.snapshot.cards}
        library={library.snapshot}
        blobs={library.blobs}
        fontFamily={library.fontFamily}
        selectedIds={draft?.adventurer.cardIds ?? []}
        onToggle={(id) => patch({ cardIds: toggleCardId(draft?.adventurer.cardIds ?? [], id) })}
        onClose={() => setPicking(false)}
      />
    </section>
  );
}
