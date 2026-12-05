import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { IconButton } from "./IconButton.tsx";
import { Icon } from "./icons.tsx";

interface SliderProps {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  onReset?: () => void;
}

function decimals(step: number): number {
  const text = String(step);
  const index = text.indexOf(".");
  return index < 0 ? 0 : text.length - index - 1;
}

export function snap(value: number, min: number, max: number, step: number): number {
  if (max <= min) return min;
  const places = decimals(step);
  const snapped = Math.round((value - min) / step) * step + min;
  const next = Math.min(max, Math.max(min, snapped));
  return Number(next.toFixed(places));
}

export function Slider({ label, min, max, step = 1, value, onChange, onReset }: SliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const shown = snap(value, min, max, step);
  const span = Math.max(step, max - min);
  const fraction = Math.min(1, Math.max(0, (shown - min) / span));

  const at = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = rect.width ? (clientX - rect.left) / rect.width : 0;
    onChange(snap(min + ratio * (max - min), min, max, step));
  };

  const drag = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    at(event.clientX);
  };

  return (
    <div className="slider">
      <span className="muted">{label}</span>
      <div className="slider-row">
        <div
          ref={trackRef}
          className="slider-track"
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={shown}
          aria-valuetext={String(shown)}
          onPointerDown={drag}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) at(event.clientX);
          }}
          onKeyDown={(event) => {
            const jump = event.shiftKey ? step * 10 : step;
            if (event.key === "ArrowRight" || event.key === "ArrowUp") onChange(snap(shown + jump, min, max, step));
            if (event.key === "ArrowLeft" || event.key === "ArrowDown") onChange(snap(shown - jump, min, max, step));
            if (event.key === "Home") onChange(min);
            if (event.key === "End") onChange(max);
          }}
        >
          <b />
          <em style={{ width: `${fraction * 100}%` }} />
          <i className="slider-thumb" style={{ left: `${fraction * 100}%` }} />
        </div>
        <span className="slider-readout">{shown}</span>
        {onReset && (
          <IconButton label={`Restablecer ${label}`} title="Restablecer" onClick={onReset}>
            <Icon name="reset" />
          </IconButton>
        )}
      </div>
    </div>
  );
}
