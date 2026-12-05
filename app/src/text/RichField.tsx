import { useEffect, useMemo, useRef, useState } from "react";
import { GLOSSARY, foldTerm, matchTerms, type GlossaryTerm } from "../model/glossary.ts";
import type { TextRun } from "../model/types.ts";
import { SlashMenu } from "./SlashMenu.tsx";
import { domToRuns, runsToHtml } from "./runs.ts";

interface RichFieldProps {
  value: TextRun[];
  onChange: (runs: TextRun[]) => void;
  label: string;
  onFocus?: () => void;
  onInsertBlock?: (kind: "feature" | "bullets") => void;
  field?: string;
}

interface BarState {
  x: number;
  y: number;
  bold: boolean;
  italic: boolean;
}

interface MenuState {
  mode: "slash" | "term";
  query: string;
  active: number;
}

const COMMANDS = [
  { id: "feature", label: "Característica", hint: "Bloque" },
  { id: "bullets", label: "Viñetas", hint: "Bloque" },
  { id: "bold", label: "Negrita", hint: "Formato" },
  { id: "italic", label: "Cursiva", hint: "Formato" },
];

function wordBeforeCaret(root: HTMLElement): string | null {
  const selection = window.getSelection();
  const anchor = selection?.anchorNode;
  if (!selection || !selection.isCollapsed || !anchor || !root.contains(anchor) || anchor.nodeType !== Node.TEXT_NODE) return null;
  const match = (anchor.textContent ?? "").slice(0, selection.anchorOffset).match(/[\p{L}]{3,}$/u);
  return match?.[0] ?? null;
}

export function RichField({ value, onChange, label, onFocus, onInsertBlock, field }: RichFieldProps) {
  const ref = useRef<HTMLDivElement>(null);
  const focused = useRef(false);
  const html = runsToHtml(value);
  const [bar, setBar] = useState<BarState | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);

  const items = useMemo(() => {
    if (!menu) return [];
    if (menu.mode === "term") {
      return matchTerms(menu.query).map((term) => ({ id: `term:${term.id}`, label: term.label, hint: term.format === "range" ? "Alcance" : "Término" }));
    }
    const query = foldTerm(menu.query);
    const commands = COMMANDS.filter((command) => !query || foldTerm(command.label).includes(query));
    const terms = matchTerms(menu.query).map((term) => ({ id: `term:${term.id}`, label: term.label, hint: term.format === "range" ? "Alcance" : "Término" }));
    return [...commands, ...terms];
  }, [menu]);

  useEffect(() => {
    const node = ref.current;
    if (!node || node.innerHTML === html) return;
    node.innerHTML = html;
    if (!focused.current) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [html]);

  const publish = () => {
    if (!ref.current) return;
    onChange(domToRuns(ref.current));
  };

  const syncBar = () => {
    const sel = window.getSelection();
    const node = ref.current;
    if (!sel || sel.isCollapsed || !node || !sel.anchorNode || !node.contains(sel.anchorNode) || sel.rangeCount === 0) {
      setBar(null);
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setBar({
      x: rect.left + rect.width / 2,
      y: rect.top,
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
    });
  };

  const format = (command: "bold" | "italic") => {
    document.execCommand(command);
    publish();
    syncBar();
  };

  const insertTerm = (term: GlossaryTerm, replacing: boolean) => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    if (replacing) {
      const selection = window.getSelection();
      const anchor = selection?.anchorNode;
      if (selection && anchor && node.contains(anchor) && anchor.nodeType === Node.TEXT_NODE) {
        const word = wordBeforeCaret(node);
        if (word) {
          const range = document.createRange();
          range.setStart(anchor, selection.anchorOffset - word.length);
          range.setEnd(anchor, selection.anchorOffset);
          selection.removeAllRanges();
          selection.addRange(range);
        }
      }
    }
    document.execCommand("insertText", false, term.label);
    if (term.format === "range") {
      const selection = window.getSelection();
      const anchor = selection?.anchorNode;
      if (selection && anchor && anchor.nodeType === Node.TEXT_NODE) {
        const end = selection.anchorOffset;
        const range = document.createRange();
        range.setStart(anchor, Math.max(0, end - term.label.length));
        range.setEnd(anchor, end);
        selection.removeAllRanges();
        selection.addRange(range);
        document.execCommand("bold");
        selection.collapseToEnd();
      }
    }
    publish();
  };

  const pick = (index: number) => {
    const item = items[index];
    if (!item || !menu) return;
    if (item.id === "feature" || item.id === "bullets") onInsertBlock?.(item.id);
    else if (item.id === "bold" || item.id === "italic") format(item.id);
    else {
      const term = GLOSSARY.find((entry) => `term:${entry.id}` === item.id);
      if (term) insertTerm(term, menu.mode === "term");
    }
    setMenu(null);
  };

  return (
    <div className="rich-field">
      <span className="muted">{label}</span>
      {bar && !menu && (
        <div className="rich-bar" style={{ left: bar.x, top: bar.y }}>
          <button type="button" className={bar.bold ? "is-on" : ""} aria-pressed={bar.bold} title="Negrita (Ctrl+B)" onMouseDown={(event) => event.preventDefault()} onClick={() => format("bold")}>B</button>
          <button type="button" className={bar.italic ? "is-on" : ""} aria-pressed={bar.italic} title="Cursiva (Ctrl+I)" onMouseDown={(event) => event.preventDefault()} onClick={() => format("italic")}>I</button>
        </div>
      )}
      {menu && <SlashMenu items={items} active={Math.min(menu.active, Math.max(0, items.length - 1))} onHover={(active) => setMenu({ ...menu, active })} onPick={pick} />}
      <div
        ref={ref}
        className="rich-input"
        contentEditable
        role="textbox"
        aria-label={label}
        data-field={field}
        aria-multiline="true"
        aria-expanded={menu ? true : undefined}
        onFocus={() => {
          focused.current = true;
          onFocus?.();
        }}
        onBlur={() => {
          focused.current = false;
          setBar(null);
          setMenu(null);
          publish();
        }}
        onKeyUp={() => {
          syncBar();
          const node = ref.current;
          if (!node || menu?.mode === "slash") return;
          const word = wordBeforeCaret(node);
          if (word && matchTerms(word).length > 0) setMenu({ mode: "term", query: word, active: 0 });
          else if (menu?.mode === "term") setMenu(null);
        }}
        onMouseUp={syncBar}
        onKeyDown={(event) => {
          if (menu) {
            if (event.key === "Escape") {
              event.preventDefault();
              setMenu(null);
              return;
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              const count = Math.max(1, items.length);
              setMenu({ ...menu, active: (menu.active + step + count) % count });
              return;
            }
            if (event.key === "Enter" || event.key === "Tab") {
              event.preventDefault();
              pick(menu.active);
              return;
            }
            if (menu.mode === "slash" && event.key === "Backspace") {
              event.preventDefault();
              if (!menu.query) setMenu(null);
              else setMenu({ ...menu, query: menu.query.slice(0, -1), active: 0 });
              return;
            }
            if (menu.mode === "slash" && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
              event.preventDefault();
              setMenu({ ...menu, query: menu.query + event.key, active: 0 });
              return;
            }
          }
          if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault();
            setMenu({ mode: "slash", query: "", active: 0 });
            return;
          }
          if (!(event.ctrlKey || event.metaKey)) return;
          const key = event.key.toLowerCase();
          if (key !== "b" && key !== "i") return;
          event.preventDefault();
          format(key === "b" ? "bold" : "italic");
        }}
        onInput={publish}
        onPaste={(event) => {
          event.preventDefault();
          const text = event.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
          publish();
        }}
      />
    </div>
  );
}
