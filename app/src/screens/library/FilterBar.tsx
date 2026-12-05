import type { CardType, ClassIdentity, Domain, Separator, Tier } from "../../model/types.ts";
import { LogoMark } from "../../ui/LogoMark.tsx";
import { Menu } from "../../ui/Menu.tsx";
import { Segmented } from "../../ui/Segmented.tsx";
import { iconForShape } from "../../ui/typeIcon.ts";
import { Icon } from "../../ui/icons.tsx";
import type { CardSort } from "../libraryQuery.ts";

interface FilterBarProps {
  types: CardType[];
  separators: Separator[];
  domains: Domain[];
  classes: ClassIdentity[];
  tiers: Tier[];
  typeId: string | null;
  domainIds: string[];
  classIds: string[];
  tierIds: string[];
  sort: CardSort;
  typeCount: Record<string, number>;
  total: number;
  shown: number;
  onType: (typeId: string | null) => void;
  onToggleDomain: (id: string) => void;
  onToggleClass: (id: string) => void;
  onToggleTier: (id: string) => void;
  onSort: (sort: CardSort) => void;
  onClear: () => void;
}

export function FilterBar({ types, separators, domains, classes, tiers, typeId, domainIds, classIds, tierIds, sort, typeCount, total, shown, onType, onToggleDomain, onToggleClass, onToggleTier, onSort, onClear }: FilterBarProps) {
  const filtersOn = typeId !== null || domainIds.length > 0 || classIds.length > 0 || tierIds.length > 0;
  return (
    <div className="filter-bar">
      <Segmented
        label="Tipo"
        value={typeId ?? "all"}
        options={[
          { id: "all", label: "Todos", count: total },
          ...types.map((type) => ({
            id: type.id,
            label: type.name,
            count: typeCount[type.id] ?? 0,
            icon: <Icon name={iconForShape(separators.find((item) => item.id === type.separatorId)?.shapeFile)} />,
          })),
        ]}
        onChange={(id) => onType(id === "all" ? null : id)}
      />
      <div className="domain-seals" role="group" aria-label="Dominios">
        {domains.map((domain) => (
          <button
            key={domain.id}
            type="button"
            className={domainIds.includes(domain.id) ? "domain-seal is-on" : "domain-seal"}
            aria-pressed={domainIds.includes(domain.id)}
            title={domain.name}
            aria-label={domain.name}
            onClick={() => onToggleDomain(domain.id)}
          >
            <LogoMark file={domain.logoFile} ink={domain.ink} color={domain.color} size={28} />
          </button>
        ))}
      </div>
      <div className="domain-seals" role="group" aria-label="Tiers">
        {tiers.map((tier) => (
          <button
            key={tier.id}
            type="button"
            className={tierIds.includes(tier.id) ? "domain-seal is-on" : "domain-seal"}
            aria-pressed={tierIds.includes(tier.id)}
            title={tier.name}
            aria-label={tier.name}
            onClick={() => onToggleTier(tier.id)}
          >
            <span className="tier-pip" style={{ background: tier.color, color: tier.ink === "white" ? "#fff" : "#111" }}>{tier.level}</span>
          </button>
        ))}
      </div>
      {classes.length > 0 && (
        <Menu
          ariaLabel="Clases"
          label="Clases"
          items={classes.map((item) => ({
            id: item.id,
            label: item.name,
            checked: classIds.includes(item.id),
            onSelect: () => onToggleClass(item.id),
          }))}
        />
      )}
      <Menu
        ariaLabel="Orden"
        label={<span className="sort-label"><SortMark /> Orden</span>}
        items={[
          { id: "name", label: "Por bandera y título", checked: sort === "name", onSelect: () => onSort("name") },
          { id: "updated", label: "Últimas modificadas", checked: sort === "updated", onSelect: () => onSort("updated") },
        ]}
      />
      {filtersOn && <button type="button" className="btn btn-ghost" onClick={onClear}>Limpiar</button>}
      <span className="filter-count">{shown === 1 ? "1 carta" : `${shown} cartas`}</span>
    </div>
  );
}

function SortMark() {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path d="M7 5v12M4.5 14.5 7 17.5 9.5 14.5M17 19V7M14.5 9.5 17 6.5 19.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
