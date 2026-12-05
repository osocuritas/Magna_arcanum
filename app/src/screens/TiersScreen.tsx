import { useCallback, useState } from "react";
import { useLibrary } from "../library/LibraryContext.tsx";
import { countTierUsage, usageLabel } from "../model/usage.ts";
import type { Tier } from "../model/types.ts";
import { CardFace } from "../render/CardFace.tsx";
import { ScaledFrame } from "../render/ScaledFrame.tsx";
import { ColorField } from "../ui/ColorField.tsx";
import { Field, newId } from "../ui/Field.tsx";
import { useShortcut } from "../ui/shortcuts.ts";
import { useDomainTint } from "../ui/tint.tsx";
import { useUndo } from "../ui/Toast.tsx";
import { useLeaveGuard } from "./guard.tsx";
import { exampleCard, withDrafts } from "./rules/previewLibrary.ts";
import { UsageFan } from "./rules/UsageFan.tsx";
import { RulesLayout } from "./rules/RulesLayout.tsx";

const LEVELS = [1, 2, 3, 4, 5] as const;

function freeLevel(tiers: Tier[]): number {
  const used = new Set(tiers.map((tier) => tier.level));
  return LEVELS.find((level) => !used.has(level)) ?? 1;
}

const blank = (level = 1): Tier => ({ id: newId(), name: "", color: "#8c3a3a", ink: "white", level });

export function TiersScreen({ onShowUsage, onOpenCard }: { onShowUsage?: (tierId: string) => void; onOpenCard?: (cardId: string) => void }) {
  const library = useLibrary();
  const undo = useUndo();
  const [draft, setDraft] = useState<Tier>(library.snapshot.tiers[0] ?? blank());
  const [message, setMessage] = useState<string | null>(null);
  const saved = library.snapshot.tiers.find((tier) => tier.id === draft.id) ?? null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useDomainTint(draft.color);

  const save = useCallback(async () => {
    const problem = await library.saveTier({ ...draft, name: draft.name.trim() });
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
    const count = countTierUsage(library.snapshot.cards, draft.id);
    const restore = await library.deleteTier(draft.id);
    setDraft(library.snapshot.tiers.find((tier) => tier.id !== draft.id) ?? blank());
    if (!restore) return;
    const used = count === 0 ? "Ninguna carta lo usaba" : count === 1 ? "Lo usaba 1 carta" : `Lo usaban ${count} cartas`;
    undo(`Tier borrado. ${used}`, restore);
  };

  const type = library.snapshot.cardTypes.find((item) => item.identity === "tier") ?? library.snapshot.cardTypes[0];
  const previewLibrary = withDrafts(library.snapshot, { tier: draft });
  const sample = library.snapshot.cards.find((card) => card.tierId === draft.id);
  const preview = type
    ? sample ?? { ...exampleCard(previewLibrary, type, draft.name || "Ejemplo"), tierId: draft.id, typeId: type.id }
    : null;

  return (
    <RulesLayout
      title="Tiers"
      lede="El color, la tinta y el nivel de la bandera se aplican a todas las cartas que usen el tier. El logotipo lo pone la plantilla."
      createLabel="+ Nuevo tier"
      onCreate={() => { setDraft(blank(freeLevel(library.snapshot.tiers))); setMessage(null); }}
      usage={{
        label: saved ? usageLabel(countTierUsage(library.snapshot.cards, draft.id)) : "Todavía no está guardado",
        onOpen: saved && countTierUsage(library.snapshot.cards, draft.id) > 0 ? () => onShowUsage?.(draft.id) : undefined,
      }}
      dirty={dirty}
      message={message}
      onSave={() => void save()}
      onDelete={() => void remove()}
      list={
        <ul className="seal-list">
          {library.snapshot.tiers.map((tier) => (
            <li key={tier.id}>
              <button type="button" className={tier.id === draft.id ? "seal active" : "seal"} onClick={() => { setDraft(tier); setMessage(null); }}>
                <TierMark tier={tier} />
                <span>{tier.name}</span>
              </button>
            </li>
          ))}
          {library.snapshot.tiers.length === 0 && <li className="muted">Todavía no hay tiers.</li>}
        </ul>
      }
      form={
        <>
          <Field label="Nombre">
            <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          </Field>
          <ColorField label="Color" value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
          <div className="field">
            <span>Nivel</span>
            <div className="ink-choice" role="radiogroup" aria-label="Nivel">
              {LEVELS.map((level) => (
                <button key={level} type="button" role="radio" aria-checked={draft.level === level} className={draft.level === level ? "btn btn-secondary is-on" : "btn btn-secondary"} onClick={() => setDraft({ ...draft, level })}>
                  {level}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Tinta</span>
            <div className="ink-choice" role="radiogroup" aria-label="Tinta">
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
          <UsageFan cards={library.snapshot.cards.filter((card) => card.tierId === draft.id).slice(0, 5)} library={previewLibrary} label="Cartas con este tier" onOpen={onOpenCard} />
        </>
      )}
    />
  );
}

function TierMark({ tier, size = 36 }: { tier: Tier; size?: number }) {
  return (
    <span className="tier-pip" style={{ width: size, height: size, background: tier.color, color: tier.ink === "white" ? "#fff" : "#111" }}>
      {tier.level}
    </span>
  );
}
