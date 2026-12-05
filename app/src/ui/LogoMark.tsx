import { useEffect, useRef } from "react";
import type { Ink } from "../model/types.ts";
import { inkHex } from "../model/color.ts";
import { sanitizeSvg } from "../pieces/parseSvg.ts";
import { recolorSvg } from "../pieces/recolor.ts";
import { usePieces } from "../pieces/PieceStore.tsx";

export function LogoMark({ file, ink = "white", color, size = 36 }: { file: string; ink?: Ink; color?: string; size?: number }) {
  const { pieces } = usePieces();
  const ref = useRef<HTMLSpanElement>(null);
  const markup = pieces.get(file)?.text ?? "";
  const fill = inkHex(ink);
  useEffect(() => {
    if (ref.current) recolorSvg(ref.current, fill);
  }, [fill, markup]);
  return (
    <span ref={ref} className="logo-mark" style={{ background: color ?? "transparent", width: size, height: size }} dangerouslySetInnerHTML={{ __html: sanitizeSvg(markup) }} />
  );
}
