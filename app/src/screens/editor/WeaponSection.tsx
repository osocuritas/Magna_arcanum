import { Field } from "../../ui/Field.tsx";
import {
  WEAPON_DAMAGES,
  WEAPON_DAMAGE_LABEL,
  WEAPON_DICE,
  WEAPON_GRIPS,
  WEAPON_GRIP_LABEL,
  WEAPON_RANGES,
  WEAPON_RANGE_LABEL,
  WEAPON_TRAITS,
  WEAPON_TRAIT_LABEL,
  formatWeaponDamage,
  type WeaponDamage,
  type WeaponDie,
  type WeaponGrip,
  type WeaponRange,
  type WeaponStats,
  type WeaponTrait,
} from "../../model/weapon.ts";

interface WeaponSectionProps {
  weapon: WeaponStats;
  onChange: (weapon: WeaponStats, key: string) => void;
}

function option<T extends string>(value: string, options: readonly T[]): T | null {
  return options.includes(value as T) ? (value as T) : null;
}

function BonusField({ value, onCommit }: { value: number; onCommit: (bonus: number) => void }) {
  return (
    <input
      key={value}
      inputMode="decimal"
      defaultValue={String(value)}
      onBlur={(event) => {
        const raw = event.currentTarget.value;
        const parsed = Number(raw.trim().replace(",", "."));
        const bonus = raw.trim() !== "" && Number.isFinite(parsed) ? Math.round(parsed) : 0;
        event.currentTarget.value = String(bonus);
        onCommit(bonus);
      }}
    />
  );
}

export function WeaponSection({ weapon, onChange }: WeaponSectionProps) {
  const set = (partial: Partial<WeaponStats>, key: string) => onChange({ ...weapon, ...partial }, key);
  return (
    <div data-field="weapon">
      <Field label="Característica">
        <select
          value={weapon.trait}
          onChange={(event) => {
            const trait = option<WeaponTrait>(event.target.value, WEAPON_TRAITS);
            if (trait) set({ trait }, "weapon-trait");
          }}
        >
          {WEAPON_TRAITS.map((id) => <option key={id} value={id}>{WEAPON_TRAIT_LABEL[id]}</option>)}
        </select>
      </Field>
      <Field label="Rango">
        <select
          value={weapon.range}
          onChange={(event) => {
            const range = option<WeaponRange>(event.target.value, WEAPON_RANGES);
            if (range) set({ range }, "weapon-range");
          }}
        >
          {WEAPON_RANGES.map((id) => <option key={id} value={id}>{WEAPON_RANGE_LABEL[id]}</option>)}
        </select>
      </Field>
      <div className="field">
        <span>Daño</span>
        <div className="damage-line">
          <div className="damage-row">
            <Field label="Dado">
              <select
                value={weapon.die}
                onChange={(event) => {
                  const die = option<WeaponDie>(event.target.value, WEAPON_DICE);
                  if (die) set({ die }, "weapon-die");
                }}
              >
                {WEAPON_DICE.map((id) => <option key={id} value={id}>{id}</option>)}
              </select>
            </Field>
            <Field label="Extra">
              <BonusField value={weapon.bonus} onCommit={(bonus) => set({ bonus }, "weapon-bonus")} />
            </Field>
            <Field label="Tipo">
              <select
                value={weapon.damage}
                onChange={(event) => {
                  const damage = option<WeaponDamage>(event.target.value, WEAPON_DAMAGES);
                  if (damage) set({ damage }, "weapon-damage");
                }}
              >
                {WEAPON_DAMAGES.map((id) => <option key={id} value={id}>{WEAPON_DAMAGE_LABEL[id]}</option>)}
              </select>
            </Field>
          </div>
          <p className="damage-result">{formatWeaponDamage(weapon)}</p>
        </div>
      </div>
      <Field label="Agarre">
        <select
          value={weapon.grip}
          onChange={(event) => {
            const grip = option<WeaponGrip>(event.target.value, WEAPON_GRIPS);
            if (grip) set({ grip }, "weapon-grip");
          }}
        >
          {WEAPON_GRIPS.map((id) => <option key={id} value={id}>{WEAPON_GRIP_LABEL[id]}</option>)}
        </select>
      </Field>
    </div>
  );
}
