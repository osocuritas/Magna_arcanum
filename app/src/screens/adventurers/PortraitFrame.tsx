import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  PORTRAIT_MAX_SCALE,
  PORTRAIT_MIN_SCALE,
  clampPortrait,
  portraitBox,
  setPortraitScale,
  zoomPortrait,
  type ImageSize,
} from "../../model/adventurer.ts";
import type { Portrait } from "../../model/types.ts";
import { Button } from "../../ui/Button.tsx";
import { Icon } from "../../ui/icons.tsx";
import { Slider } from "../../ui/Slider.tsx";
import { imageExt, readFile } from "../editor/files.ts";

function useImageSize(url: string | null): ImageSize | null {
  const [size, setSize] = useState<ImageSize | null>(null);
  useEffect(() => {
    if (!url) {
      setSize(null);
      return;
    }
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (alive) setSize({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = url;
    return () => {
      alive = false;
    };
  }, [url]);
  return size;
}

function placedStyle(portrait: Portrait, natural: ImageSize | null): CSSProperties {
  const fitted = natural ? portraitBox(clampPortrait(portrait, natural), natural) : null;
  if (!fitted) return { width: "100%", height: "100%", objectFit: "cover" };
  return {
    position: "absolute",
    width: `${fitted.w * 100}%`,
    height: `${fitted.h * 100}%`,
    left: `${fitted.left * 100}%`,
    top: `${fitted.top * 100}%`,
    maxWidth: "none",
  };
}

function publishImage(file: File, onImage: (url: string, fileName: string) => void) {
  if (file.type !== "image/png" && file.type !== "image/jpeg" && file.type !== "image/webp") return;
  void readFile(file).then((url) => onImage(url, `portrait.${imageExt(file)}`));
}

interface PortraitPlateProps {
  name: string;
  imageUrl: string | null;
  portrait: Portrait;
  variant?: "hero" | "mini";
  editing?: boolean;
  onPortrait?: (portrait: Portrait) => void;
  onImage?: (url: string, fileName: string) => void;
}

export function PortraitPlate({ name, imageUrl, portrait, variant = "hero", editing = false, onPortrait, onImage }: PortraitPlateProps) {
  const windowRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const portraitRef = useRef(portrait);
  const onPortraitRef = useRef(onPortrait);
  const natural = useImageSize(imageUrl);
  const naturalRef = useRef(natural);
  const [over, setOver] = useState(false);
  const movable = editing && variant === "hero" && !!imageUrl;
  portraitRef.current = portrait;
  onPortraitRef.current = onPortrait;
  naturalRef.current = natural;

  useEffect(() => {
    const node = windowRef.current;
    if (!node || !editing || variant !== "hero") return;
    const onWheel = (event: WheelEvent) => {
      if (!portraitRef.current.file) return;
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      const focus = rect.width > 0 && rect.height > 0
        ? { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
        : null;
      const factor = Math.exp(-event.deltaY * 0.0012);
      onPortraitRef.current?.(zoomPortrait(portraitRef.current, factor, focus, naturalRef.current));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [editing, variant]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!movable || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, ox: portrait.offsetX, oy: portrait.offsetY };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    onPortrait?.(clampPortrait({
      ...portraitRef.current,
      offsetX: current.ox + (event.clientX - current.x) / rect.width,
      offsetY: current.oy + (event.clientY - current.y) / rect.height,
    }, natural));
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!editing || variant !== "hero") return;
    event.preventDefault();
    setOver(false);
    const file = event.dataTransfer.files[0];
    if (file && onImage) publishImage(file, onImage);
  };

  return (
    <div className={variant === "mini" ? "portrait-plate is-mini" : over ? "portrait-plate is-over" : "portrait-plate"}>
      <div
        ref={windowRef}
        className={movable ? "portrait-window is-movable" : "portrait-window"}
        onPointerDown={movable ? onPointerDown : undefined}
        onPointerMove={movable ? onPointerMove : undefined}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onDragOver={editing ? (event) => { event.preventDefault(); setOver(true); } : undefined}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        {imageUrl ? (
          <img src={imageUrl} alt={name ? `Retrato de ${name}` : "Retrato del aventurero"} draggable={false} style={placedStyle(portrait, natural)} />
        ) : (
          <span className="portrait-empty"><Icon name="adventurer" size={variant === "mini" ? 14 : 42} /></span>
        )}
      </div>
    </div>
  );
}

interface PortraitControlsProps {
  imageUrl: string | null;
  portrait: Portrait;
  onPortrait: (portrait: Portrait) => void;
  onImage: (url: string, fileName: string) => void;
  onClear: () => void;
}

export function PortraitControls({ imageUrl, portrait, onPortrait, onImage, onClear }: PortraitControlsProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const natural = useImageSize(imageUrl);
  return (
    <div className="portrait-controls">
      <div className="row">
        <Button onClick={() => inputRef.current?.click()}>Elegir imagen…</Button>
        {imageUrl && <Button variant="ghost" onClick={onClear}>Quitar</Button>}
        {imageUrl && <Button variant="ghost" onClick={() => onPortrait({ ...portrait, offsetX: 0, offsetY: 0 })}>Centrar</Button>}
      </div>
      {imageUrl && (
        <Slider
          label="Zoom"
          min={PORTRAIT_MIN_SCALE}
          max={PORTRAIT_MAX_SCALE}
          step={0.05}
          value={portrait.scale}
          onChange={(scale) => onPortrait(setPortraitScale(portrait, scale, natural))}
          onReset={() => onPortrait(setPortraitScale(portrait, 1, natural))}
        />
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) publishImage(file, onImage);
        }}
      />
      <p className="muted">Arrastra la imagen para encuadrarla, o suéltala encima. La rueda cambia el zoom.</p>
    </div>
  );
}
