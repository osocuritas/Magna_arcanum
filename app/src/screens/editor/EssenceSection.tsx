import { USAGE_MARKS } from "../../model/geometry.ts";
import type { Card, CardType, ClassIdentity, Domain, Folder, Separator, Tier } from "../../model/types.ts";
import type { ResolvedCard } from "../../model/resolve.ts";
import { effectiveTextMode } from "../../model/resolve.ts";
import { Field } from "../../ui/Field.tsx";
import { Icon } from "../../ui/icons.tsx";
import { Segmented } from "../../ui/Segmented.tsx";
import { iconForShape } from "../../ui/typeIcon.ts";
import { Pips } from "../../ui/Pips.tsx";
import { Stepper } from "../../ui/Stepper.tsx";
import { sortedFolders } from "../libraryQuery.ts";

interface EssenceSectionProps {
  card: Card;
  type: CardType;
  separator: Separator;
  resolved: ResolvedCard | null;
  types: CardType[];
  separators: Separator[];
  folders: Folder[];
  domains: Domain[];
  classes: ClassIdentity[];
  tiers: Tier[];
  onType: (typeId: string) => void;
  onChange: (partial: Partial<Card>, key?: string) => void;
  onFocusZone: (zone: "plate" | "secondText" | "flag" | "cost" | "marks") => void;
}

export function EssenceSection({ card, type, separator, resolved, types, separators, folders, domains, classes, tiers, onType, onChange, onFocusZone }: EssenceSectionProps) {
  const textMode = effectiveTextMode(type, separator);
  const folderValue = folders.some((folder) => folder.id === card.folderId) ? card.folderId ?? "" : "";
  return (
    <>
      <Segmented
        label="Tipo"
        value={card.typeId}
        options={types.map((item) => {
          const shape = separators.find((entry) => entry.id === item.separatorId)?.shapeFile;
          return { id: item.id, label: item.name, icon: <Icon name={iconForShape(shape)} /> };
        })}
        onChange={onType}
      />
      <Field label="Carpeta">
        <select value={folderValue} onChange={(event) => onChange({ folderId: event.target.value || null }, "folder")}>
          <option value="">Sin carpeta</option>
          {sortedFolders(folders).map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
        </select>
      </Field>
      {type.identity === "domain" && <p className="muted">La placa muestra el nombre del dominio.</p>}
      {type.identity === "class" && <p className="muted">La placa muestra el nombre de la clase.</p>}
      {type.identity === "tier" && <p className="muted">La placa muestra el nombre del tier. El número de la bandera es su nivel.</p>}
      {type.identity === "none" && textMode === "fixed" && <p className="muted">La placa muestra: {resolved?.plateText}</p>}
      {separator.secondText?.mode === "input" && (
        <Field label="Texto secundario">
          <input data-field="secondText" value={card.secondText ?? ""} onFocus={() => onFocusZone("secondText")} onChange={(event) => onChange({ secondText: event.target.value }, "secondText")} />
        </Field>
      )}
      {separator.secondText?.mode === "fixed" && <p className="muted">El texto secundario muestra: {separator.secondText.fixedText}</p>}
      {type.identity === "domain" && (
        <Field label="Dominio">
          <select data-field="plate" value={card.domainId ?? ""} onFocus={() => onFocusZone("plate")} onChange={(event) => onChange({ domainId: event.target.value || null }, "plate")}>
            <option value="">Elegir</option>
            {domains.map((domain) => <option key={domain.id} value={domain.id}>{domain.name}</option>)}
          </select>
        </Field>
      )}
      {type.identity === "class" && (
        <Field label="Clase">
          <select data-field="plate" value={card.classId ?? ""} onFocus={() => onFocusZone("plate")} onChange={(event) => onChange({ classId: event.target.value || null }, "plate")}>
            <option value="">Elegir</option>
            {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
      )}
      {type.identity === "tier" && (
        <Field label="Tier">
          <select data-field="plate" value={card.tierId ?? ""} onFocus={() => onFocusZone("plate")} onChange={(event) => onChange({ tierId: event.target.value || null }, "plate")}>
            <option value="">Elegir</option>
            {tiers.map((tier) => <option key={tier.id} value={tier.id}>{tier.name}</option>)}
          </select>
        </Field>
      )}
      {(type.showCost || (type.showFlag && type.identity !== "class" && type.identity !== "tier")) && (
        <div className="stat-row">
          {type.showFlag && type.identity !== "class" && type.identity !== "tier" && (
            <div data-field="flag" onFocusCapture={() => onFocusZone("flag")}>
              <Pips label="Bandera" value={card.bannerNumber} onChange={(bannerNumber) => onChange({ bannerNumber }, "flag")} />
            </div>
          )}
          {type.showCost && (
            <div data-field="cost" onFocusCapture={() => onFocusZone("cost")}>
              <Stepper label="Coste" icon={<Icon name="cost" />} min={0} max={99} allowEmpty value={card.stressCost} onChange={(stressCost) => onChange({ stressCost }, "cost")} />
            </div>
          )}
        </div>
      )}
      {type.usageMarks && (
        <div data-field="marks" onFocusCapture={() => onFocusZone("marks")}>
          <Pips
            label={type.profile === "armor" ? "Armaduras" : "Usos"}
            max={USAGE_MARKS.max}
            value={card.usageMarks > 0 ? card.usageMarks : null}
            onChange={(usageMarks) => onChange({ usageMarks: usageMarks ?? 0 }, "marks")}
          />
        </div>
      )}
    </>
  );
}
