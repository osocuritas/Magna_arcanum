import { useCallback, useState } from "react";
import { useLibrary } from "../library/LibraryContext.tsx";
import { countClassUsage, usageLabel } from "../model/usage.ts";
import type { ClassIdentity } from "../model/types.ts";
import { CardFace } from "../render/CardFace.tsx";
import { ScaledFrame } from "../render/ScaledFrame.tsx";
import { Field, newId } from "../ui/Field.tsx";
import { LogoMark } from "../ui/LogoMark.tsx";
import { useShortcut } from "../ui/shortcuts.ts";
import { useDomainTint } from "../ui/tint.tsx";
import { useUndo } from "../ui/Toast.tsx";
import { useLeaveGuard } from "./guard.tsx";
import { exampleCard, withDrafts } from "./rules/previewLibrary.ts";
import { UsageFan } from "./rules/UsageFan.tsx";
import { RulesLayout } from "./rules/RulesLayout.tsx";

const blank = (): ClassIdentity => ({ id: newId(), name: "", primaryDomainId: "", secondaryDomainId: "" });

export function ClassesScreen({ onShowUsage, onOpenCard }: { onShowUsage?: (classId: string) => void; onOpenCard?: (cardId: string) => void }) {
  const library = useLibrary();
  const undo = useUndo();
  const [draft, setDraft] = useState<ClassIdentity>(library.snapshot.classes[0] ?? blank());
  const [message, setMessage] = useState<string | null>(null);
  const saved = library.snapshot.classes.find((item) => item.id === draft.id) ?? null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const primary = library.snapshot.domains.find((domain) => domain.id === draft.primaryDomainId);
  useDomainTint(primary?.color ?? null);

  const save = useCallback(async () => {
    const problem = await library.saveClass({ ...draft, name: draft.name.trim() });
    setMessage(problem);
    return !problem;
  }, [draft, library]);

  useLeaveGuard(dirty, save);
  useShortcut("ctrl+s", () => void save(), { allowInField: true });

  const remove = async () => {
    if (!saved) {
      setDraft(blank());
      return;
    }
    const count = countClassUsage(library.snapshot.cards, draft.id);
    const restore = await library.deleteClass(draft.id);
    setDraft(library.snapshot.classes.find((item) => item.id !== draft.id) ?? blank());
    if (!restore) return;
    const used = count === 0 ? "Ninguna carta la usaba" : count === 1 ? "La usaba 1 carta" : `La usaban ${count} cartas`;
    undo(`Clase borrada. ${used}`, restore);
  };

  const type = library.snapshot.cardTypes.find((item) => item.identity === "class") ?? library.snapshot.cardTypes[0];
  const previewLibrary = withDrafts(library.snapshot, { classIdentity: { ...draft, name: draft.name || "Ejemplo" } });
  const sample = library.snapshot.cards.find((card) => card.classId === draft.id);
  const preview = type ? sample ?? { ...exampleCard(previewLibrary, type), classId: draft.id, typeId: type.id, name: draft.name || "Ejemplo" } : null;

  const choose = (key: "primaryDomainId" | "secondaryDomainId", id: string) => setDraft({ ...draft, [key]: id });

  return (
    <RulesLayout
      title="Clases"
      lede="El primer dominio es el color primario y la tinta de los dos logos. El segundo es el color secundario."
      createLabel="+ Nueva clase"
      onCreate={() => { setDraft(blank()); setMessage(null); }}
      usage={{
        label: saved ? usageLabel(countClassUsage(library.snapshot.cards, draft.id)) : "Todavía no está guardada",
        onOpen: saved && countClassUsage(library.snapshot.cards, draft.id) > 0 ? () => onShowUsage?.(draft.id) : undefined,
      }}
      dirty={dirty}
      message={message}
      onSave={() => void save()}
      onDelete={() => void remove()}
      list={
        <ul className="seal-list">
          {library.snapshot.classes.map((item) => {
            const domain = library.snapshot.domains.find((entry) => entry.id === item.primaryDomainId);
            return (
              <li key={item.id}>
                <button type="button" className={item.id === draft.id ? "seal active" : "seal"} onClick={() => { setDraft(item); setMessage(null); }}>
                  {domain && <LogoMark file={domain.logoFile} ink={domain.ink} color={domain.color} />}
                  <span>{item.name}</span>
                </button>
              </li>
            );
          })}
          {library.snapshot.classes.length === 0 && <li className="muted">Crea antes los dominios y luego la clase.</li>}
        </ul>
      }
      form={
        <>
          <Field label="Nombre">
            <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          </Field>
          <DomainChoice label="Dominio primario" value={draft.primaryDomainId} onChange={(id) => choose("primaryDomainId", id)} />
          <DomainChoice label="Dominio secundario" value={draft.secondaryDomainId} onChange={(id) => choose("secondaryDomainId", id)} />
        </>
      }
      preview={preview && (
        <>
          <ScaledFrame contain>
            <CardFace card={preview} library={previewLibrary} fontFamily={library.fontFamily} imageUrl={null} />
          </ScaledFrame>
          <UsageFan cards={library.snapshot.cards.filter((card) => card.classId === draft.id).slice(0, 5)} library={previewLibrary} label="Cartas con esta clase" onOpen={onOpenCard} />
        </>
      )}
    />
  );
}

function DomainChoice({ label, value, onChange }: { label: string; value: string; onChange: (id: string) => void }) {
  const library = useLibrary();
  return (
    <div className="field">
      <span>{label}</span>
      <div className="seal-list" role="radiogroup" aria-label={label}>
        {library.snapshot.domains.map((domain) => (
          <button key={domain.id} type="button" role="radio" aria-checked={value === domain.id} className={value === domain.id ? "seal active" : "seal"} onClick={() => onChange(domain.id)}>
            <LogoMark file={domain.logoFile} ink={domain.ink} color={domain.color} />
            <span>{domain.name}</span>
          </button>
        ))}
        {library.snapshot.domains.length === 0 && <p className="muted">Todavía no hay dominios.</p>}
      </div>
    </div>
  );
}
