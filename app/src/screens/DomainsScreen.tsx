import { useCallback, useState } from "react";
import { BUILTIN_LOGOS } from "../pieces/catalog.ts";
import { inkHint } from "../pieces/parseSvg.ts";
import { usePieces } from "../pieces/PieceStore.tsx";
import { useLibrary } from "../library/LibraryContext.tsx";
import { countDomainUsage, usageLabel } from "../model/usage.ts";
import type { Domain, Ink } from "../model/types.ts";
import { CardFace } from "../render/CardFace.tsx";
import { ScaledFrame } from "../render/ScaledFrame.tsx";
import { ColorField } from "../ui/ColorField.tsx";
import { Field, newId } from "../ui/Field.tsx";
import { LogoMark } from "../ui/LogoMark.tsx";
import { useShortcut } from "../ui/shortcuts.ts";
import { logoLabel } from "../ui/typeIcon.ts";
import { useDomainTint } from "../ui/tint.tsx";
import { useUndo } from "../ui/Toast.tsx";
import { VisualPicker } from "../ui/VisualPicker.tsx";
import { useLeaveGuard } from "./guard.tsx";
import { cardUsesDomain } from "../model/resolve.ts";
import { exampleCard, withDrafts } from "./rules/previewLibrary.ts";
import { UsageFan } from "./rules/UsageFan.tsx";
import { RulesLayout } from "./rules/RulesLayout.tsx";

const blank = (): Domain => ({ id: newId(), name: "", color: "#8c3a3a", logoFile: BUILTIN_LOGOS[0], ink: "white" });

export function DomainsScreen({ onShowUsage, onOpenCard }: { onShowUsage?: (domainId: string) => void; onOpenCard?: (cardId: string) => void }) {
  const library = useLibrary();
  const { pieces } = usePieces();
  const undo = useUndo();
  const [draft, setDraft] = useState<Domain>(library.snapshot.domains[0] ?? blank());
  const [message, setMessage] = useState<string | null>(null);
  const saved = library.snapshot.domains.find((domain) => domain.id === draft.id) ?? null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useDomainTint(draft.color);

  const chooseLogo = (logoFile: string) => {
    const text = pieces.get(logoFile)?.text ?? "";
    const ink: Ink = text ? inkHint(text) : draft.ink;
    setDraft({ ...draft, logoFile, ink });
  };

  const save = useCallback(async () => {
    const problem = await library.saveDomain({ ...draft, name: draft.name.trim() });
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
    const count = countDomainUsage(library.snapshot.cards, library.snapshot.classes, draft.id);
    const restore = await library.deleteDomain(draft.id);
    setDraft(library.snapshot.domains.find((domain) => domain.id !== draft.id) ?? blank());
    if (!restore) return;
    const used = count === 0 ? "Ninguna carta lo usaba" : count === 1 ? "Lo usaba 1 carta" : `Lo usaban ${count} cartas`;
    undo(`Dominio borrado. ${used}`, restore);
  };

  const type = library.snapshot.cardTypes.find((item) => item.identity === "domain") ?? library.snapshot.cardTypes[0];
  const previewLibrary = withDrafts(library.snapshot, { domain: draft });
  const sample = library.snapshot.cards.find((card) => card.domainId === draft.id);
  const preview = type
    ? sample ?? { ...exampleCard(previewLibrary, type, draft.name || "Ejemplo"), domainId: draft.id, typeId: type.id }
    : null;

  return (
    <RulesLayout
      title="Dominios"
      lede="El color, el logotipo y la tinta se aplican a todas las cartas que usen el dominio."
      createLabel="+ Nuevo dominio"
      onCreate={() => { setDraft(blank()); setMessage(null); }}
      usage={{
        label: saved ? usageLabel(countDomainUsage(library.snapshot.cards, library.snapshot.classes, draft.id)) : "Todavía no está guardado",
        onOpen: saved && countDomainUsage(library.snapshot.cards, library.snapshot.classes, draft.id) > 0 ? () => onShowUsage?.(draft.id) : undefined,
      }}
      dirty={dirty}
      message={message}
      onSave={() => void save()}
      onDelete={() => void remove()}
      list={
        <ul className="seal-list">
          {library.snapshot.domains.map((domain) => (
            <li key={domain.id}>
              <button type="button" className={domain.id === draft.id ? "seal active" : "seal"} onClick={() => { setDraft(domain); setMessage(null); }}>
                <LogoMark file={domain.logoFile} ink={domain.ink} color={domain.color} />
                <span>{domain.name}</span>
              </button>
            </li>
          ))}
          {library.snapshot.domains.length === 0 && <li className="muted">Todavía no hay dominios.</li>}
        </ul>
      }
      form={
        <>
          <Field label="Nombre">
            <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          </Field>
          <ColorField label="Color" value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
          <VisualPicker
            label="Logotipo"
            value={draft.logoFile}
            options={library.logoChoices.map((file) => ({
              id: file,
              label: logoLabel(file),
              preview: <LogoMark file={file} ink={draft.ink} color={draft.color} size={48} />,
            }))}
            onChange={chooseLogo}
          />
          <div className="field">
            <span>Tinta del logo</span>
            <div className="ink-choice" role="radiogroup" aria-label="Tinta del logo">
              {(["white", "black"] as const).map((ink) => (
                <button key={ink} type="button" role="radio" aria-checked={draft.ink === ink} className={draft.ink === ink ? "btn btn-secondary is-on" : "btn btn-secondary"} onClick={() => setDraft({ ...draft, ink })}>
                  <i className="ink-dot" style={{ background: ink === "white" ? "#fff" : "#111" }} />
                  {ink === "white" ? "Blanco" : "Negro"}
                </button>
              ))}
            </div>
          </div>
        </>
      }
      preview={preview && (
        <>
          <ScaledFrame contain>
            <CardFace card={preview} library={previewLibrary} fontFamily={library.fontFamily} imageUrl={null} />
          </ScaledFrame>
          <UsageFan cards={library.snapshot.cards.filter((card) => cardUsesDomain(card, draft.id, library.snapshot.classes)).slice(0, 5)} library={previewLibrary} label="Cartas con este dominio" onOpen={onOpenCard} />
        </>
      )}
    />
  );
}
