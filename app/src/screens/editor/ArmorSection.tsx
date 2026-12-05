import { formatArmorLimits, type ArmorStats } from "../../model/armor.ts";
import { Field } from "../../ui/Field.tsx";

interface ArmorSectionProps {
  armor: ArmorStats;
  onChange: (armor: ArmorStats, key: string) => void;
}

function whole(raw: string): number {
  const parsed = Number(raw.trim().replace(",", "."));
  return raw.trim() !== "" && Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
}

function IntegerField({ value, onCommit }: { value: number; onCommit: (next: number) => void }) {
  return (
    <input
      key={value}
      inputMode="numeric"
      defaultValue={String(value)}
      onBlur={(event) => {
        const next = whole(event.currentTarget.value);
        event.currentTarget.value = String(next);
        onCommit(next);
      }}
    />
  );
}

export function ArmorSection({ armor, onChange }: ArmorSectionProps) {
  const setMinor = (minor: number) => {
    const major = armor.major > minor ? armor.major : minor + 1;
    onChange({ minor, major }, "armor-minor");
  };
  const setMajor = (major: number) => {
    onChange({ minor: armor.minor, major: major > armor.minor ? major : armor.minor + 1 }, "armor-major");
  };
  return (
    <div data-field="armor">
      <div className="damage-line">
        <div className="armor-limits">
          <Field label="Límite menor">
            <IntegerField value={armor.minor} onCommit={setMinor} />
          </Field>
          <Field label="Límite mayor">
            <IntegerField value={armor.major} onCommit={setMajor} />
          </Field>
        </div>
        <p className="damage-result">{formatArmorLimits(armor)}</p>
      </div>
    </div>
  );
}
