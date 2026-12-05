import type { ReactNode } from "react";
import { Button } from "../../ui/Button.tsx";
import { Menu } from "../../ui/Menu.tsx";
import { SaveSeal } from "../../ui/SaveSeal.tsx";
import { Icon } from "../../ui/icons.tsx";
import { Panel } from "../../ui/Panel.tsx";

interface RulesLayoutProps {
  title: string;
  lede: string;
  createLabel: string;
  onCreate: () => void;
  list: ReactNode;
  form: ReactNode;
  preview: ReactNode;
  usage: { label: string; onOpen?: () => void };
  dirty: boolean;
  message?: string | null;
  onSave: () => void;
  onDelete?: () => void;
}

export function RulesLayout({ title, lede, createLabel, onCreate, list, form, preview, usage, dirty, message, onSave, onDelete }: RulesLayoutProps) {
  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{title}</h1>
        <SaveSeal dirty={dirty} form="rules-form" />
        {onDelete && (
          <Menu
            ariaLabel="Más acciones"
            variant="ghost"
            align="end"
            label={<Icon name="more" />}
            items={[{ id: "delete", label: "Borrar", danger: true, onSelect: onDelete }]}
          />
        )}
      </header>
      <p className="muted rules-note">{lede}</p>
      <div className="rules-layout">
        <Panel className="rules-side">
          <Button onClick={onCreate}>{createLabel}</Button>
          {list}
        </Panel>
        <form id="rules-form" className="panel rules-form" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
          {form}
          {message && <p className="warning">{message}</p>}
        </form>
        <div className="rules-preview">
          {preview}
          {usage.onOpen ? (
            <button type="button" className="usage usage-link" title={usage.label} onClick={usage.onOpen}>{usage.label}</button>
          ) : (
            <p className="usage" title={usage.label}>{usage.label}</p>
          )}
        </div>
      </div>
    </section>
  );
}
