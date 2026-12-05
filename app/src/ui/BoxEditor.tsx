import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { clamp } from "../model/geometry.ts";
import type { TextBox } from "../model/types.ts";
import { dragBox, type DragMode } from "./dragBox.ts";

export interface EditorBox {
  id: string;
  label: string;
  box: TextBox;
}

interface BoxEditorProps {
  frame: { w: number; h: number };
  boxes: EditorBox[];
  onBox: (id: string, box: TextBox) => void;
  clip?: number;
  onClip?: (clip: number) => void;
  children: (scale: number) => ReactNode;
}

export function BoxEditor({ frame, boxes, onBox, clip, onClip, children }: BoxEditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(0.5);
  const [scale, setScale] = useState(0.5);
  const [active, setActive] = useState(boxes[0]?.id ?? "");
  scaleRef.current = scale;

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const apply = () => {
      const next = (node.clientWidth || frame.w) / frame.w;
      setScale(next || 0.5);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [frame.w]);

  const drag = (event: ReactPointerEvent, mode: DragMode | "clip", id?: string) => {
    event.preventDefault();
    event.stopPropagation();
    const origin = { x: event.clientX, y: event.clientY };
    const start = id ? boxes.find((item) => item.id === id)?.box : undefined;
    const startClip = clip ?? 0;
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - origin.x) / scaleRef.current;
      const dy = (ev.clientY - origin.y) / scaleRef.current;
      if (mode === "clip") {
        onClip?.(clamp(Math.round((startClip + dy / frame.h) * 100) / 100, 0, 1));
        return;
      }
      if (start && id) onBox(id, dragBox(start, mode, dx, dy, frame));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className="box-editor" ref={ref}>
      <div className="box-stage" style={{ height: frame.h * scale }}>
        {children(scale)}
        {boxes.map((item) => (
          <div
            key={item.id}
            className={active === item.id ? "edit-box is-on" : "edit-box"}
            role="group"
            tabIndex={0}
            aria-label={item.label}
            style={{ left: item.box.x * scale, top: item.box.y * scale, width: item.box.w * scale, height: item.box.h * scale }}
            onPointerDown={(event) => {
              setActive(item.id);
              drag(event, "move", item.id);
            }}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 10 : 1;
              const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key as "ArrowLeft"];
              if (!delta) return;
              event.preventDefault();
              onBox(item.id, dragBox(item.box, "move", delta[0], delta[1], frame));
            }}
          >
            <small>{item.label}</small>
            {(["nw", "ne", "sw", "se"] as const).map((handle) => (
              <i
                key={handle}
                className={handle}
                onPointerDown={(event) => {
                  setActive(item.id);
                  drag(event, handle, item.id);
                }}
              />
            ))}
          </div>
        ))}
        {onClip && clip !== undefined && (
          <div className="clip-line" style={{ top: clip * frame.h * scale }} onPointerDown={(event) => drag(event, "clip")}>
            <b>{clip.toFixed(2)}</b>
          </div>
        )}
      </div>
    </div>
  );
}
