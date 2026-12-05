import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CANVAS_H, CANVAS_W } from "../model/geometry.ts";
import { useTilt } from "../ui/useTilt.ts";

export function ScaledFrame({ children, contain = false, tilt = false }: { children: ReactNode; contain?: boolean; tilt?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.35);
  const lean = useTilt(tilt);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const apply = () => {
      const byWidth = node.clientWidth / CANVAS_W;
      if (!contain) {
        setScale(byWidth || 0.35);
        return;
      }
      const byHeight = node.clientHeight / CANVAS_H;
      setScale(Math.min(byWidth, byHeight) || 0.35);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [contain]);

  const frameClass = ["scaled-frame", contain ? "contain" : "", lean.canTilt ? "is-tilting" : ""].filter(Boolean).join(" ");

  return (
    <div ref={ref} className={frameClass}>
      <div
        ref={lean.ref}
        className={lean.canTilt ? "scaled-card is-tilting" : "scaled-card"}
        style={{ width: CANVAS_W * scale, height: CANVAS_H * scale, ["--card-scale" as string]: String(scale) }}
        onPointerMove={lean.onPointerMove}
        onPointerLeave={lean.onPointerLeave}
      >
        <div style={{ width: CANVAS_W, height: CANVAS_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div>
      </div>
    </div>
  );
}
