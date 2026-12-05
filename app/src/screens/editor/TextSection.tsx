import type { CardBlock } from "../../model/types.ts";
import { runsToPlain } from "../../text/runs.ts";
import { RichField } from "../../text/RichField.tsx";
import { Button } from "../../ui/Button.tsx";
import { Field } from "../../ui/Field.tsx";
import { Icon } from "../../ui/icons.tsx";
import { IconButton } from "../../ui/IconButton.tsx";
import { blockZone } from "../../render/zones.ts";

interface TextSectionProps {
  name: string;
  blocks: CardBlock[];
  onName: (name: string) => void;
  onFocusName: () => void;
  onChange: (blocks: CardBlock[]) => void;
  onFocusBlock: (index: number) => void;
  onInsertAfter?: (index: number, kind: "feature" | "bullets") => void;
}

export function textLength(blocks: CardBlock[]): number {
  return blocks.reduce((sum, block) => {
    if (block.type === "feature") return sum + block.title.length + runsToPlain(block.body).length;
    return sum + block.items.reduce((inner, item) => inner + runsToPlain(item).length, 0);
  }, 0);
}

function move<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

const emptyRun = { text: "", bold: false, italic: false };

export function TextSection({ name, blocks, onName, onFocusName, onChange, onFocusBlock, onInsertAfter }: TextSectionProps) {
  const update = (index: number, block: CardBlock) => {
    onChange(blocks.map((item, itemIndex) => (itemIndex === index ? block : item)));
  };
  return (
    <>
      <Field label="Título">
        <input data-field="heading" value={name} onFocus={onFocusName} onChange={(event) => onName(event.target.value)} />
      </Field>
      {blocks.map((block, index) => (
        <article
          className="block"
          key={`${block.type}-${index}`}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            const from = Number(event.dataTransfer.getData("text/plain"));
            if (Number.isFinite(from)) onChange(move(blocks, from, index));
          }}
        >
          <div className="row">
            <button
              type="button"
              className="grip"
              draggable
              aria-label="Mover bloque"
              title="Arrastra para ordenar. Alt+flecha también lo mueve."
              onDragStart={(event) => {
                event.dataTransfer.setData("text/plain", String(index));
                event.dataTransfer.effectAllowed = "move";
              }}
              onKeyDown={(event) => {
                if (!event.altKey) return;
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  onChange(move(blocks, index, index - 1));
                }
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  onChange(move(blocks, index, index + 1));
                }
              }}
            >
              <Icon name="grip" />
            </button>
            <strong>{block.type === "feature" ? "Característica" : "Viñetas"}</strong>
            <IconButton className="ghost-x" label="Borrar bloque" variant="ghost" onClick={() => onChange(blocks.filter((_, itemIndex) => itemIndex !== index))}>
              <Icon name="close" />
            </IconButton>
          </div>
          {block.type === "feature" ? (
            <>
              <Field label="Nombre">
                <input data-field={blockZone(index)} value={block.title} onFocus={() => onFocusBlock(index)} onChange={(event) => update(index, { ...block, title: event.target.value })} />
              </Field>
              <RichField label="Descripción" field={blockZone(index)} value={block.body} onFocus={() => onFocusBlock(index)} onInsertBlock={(kind) => onInsertAfter?.(index, kind)} onChange={(body) => update(index, { ...block, body })} />
            </>
          ) : (
            <>
              {block.items.map((item, itemIndex) => (
                <div key={itemIndex}>
                  <RichField
                    label={`Viñeta ${itemIndex + 1}`}
                    field={blockZone(index)}
                    value={item}
                    onFocus={() => onFocusBlock(index)}
                    onInsertBlock={(kind) => onInsertAfter?.(index, kind)}
                    onChange={(runs) => update(index, { ...block, items: block.items.map((entry, entryIndex) => (entryIndex === itemIndex ? runs : entry)) })}
                  />
                  <Button variant="ghost" onClick={() => update(index, { ...block, items: block.items.filter((_, entryIndex) => entryIndex !== itemIndex) })}>Quitar viñeta</Button>
                </div>
              ))}
              <div className="add-slot">
                <Button variant="ghost" onClick={() => update(index, { ...block, items: [...block.items, [{ ...emptyRun }]] })}>Añadir viñeta</Button>
              </div>
            </>
          )}
        </article>
      ))}
      <div className="add-slot">
        <Button variant="ghost" onClick={() => onChange([...blocks, { type: "feature", title: "", body: [{ ...emptyRun }] }])}>Añadir característica</Button>
        <Button variant="ghost" onClick={() => onChange([...blocks, { type: "bullets", items: [[{ ...emptyRun }]] }])}>Añadir viñetas</Button>
      </div>
    </>
  );
}
