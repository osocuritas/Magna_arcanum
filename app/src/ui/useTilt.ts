import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { reducedMotion } from "./motion.ts";

const MAX_TILT = 7;

interface Tilt {
  x: string;
  y: string;
  sx: string;
  sy: string;
  leaning: boolean;
}

const FLAT: Tilt = { x: "0deg", y: "0deg", sx: "50%", sy: "30%", leaning: false };

function writeTilt(node: HTMLDivElement, tilt: Tilt) {
  node.style.setProperty("--tilt-x", tilt.x);
  node.style.setProperty("--tilt-y", tilt.y);
  node.style.setProperty("--shine-x", tilt.sx);
  node.style.setProperty("--shine-y", tilt.sy);
  node.classList.toggle("is-leaning", tilt.leaning);
}

export function useTilt(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<Tilt>(FLAT);
  const canTilt = enabled && !reducedMotion();

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!canTilt) tiltRef.current = FLAT;
    writeTilt(node, tiltRef.current);
  });

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const next: Tilt = {
      x: `${((py - 0.5) * 2 * MAX_TILT).toFixed(2)}deg`,
      y: `${((0.5 - px) * 2 * MAX_TILT).toFixed(2)}deg`,
      sx: `${(px * 100).toFixed(1)}%`,
      sy: `${(py * 100).toFixed(1)}%`,
      leaning: true,
    };
    tiltRef.current = next;
    writeTilt(event.currentTarget, next);
  };

  const onPointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    tiltRef.current = FLAT;
    writeTilt(event.currentTarget, FLAT);
  };

  return {
    ref,
    canTilt,
    onPointerMove: canTilt ? onPointerMove : undefined,
    onPointerLeave: canTilt ? onPointerLeave : undefined,
  };
}
