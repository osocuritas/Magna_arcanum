import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { PIECE_FILES, pieceUrl } from "./catalog.ts";
import { canvasUrl, cropToAlpha, paintPng, type PaintRequest } from "./paint.ts";
import { parseSvg, type ParsedPiece } from "./parseSvg.ts";

interface PieceContextValue {
  ready: boolean;
  pieces: Map<string, ParsedPiece>;
  paint: (file: string, request: PaintRequest, crop?: boolean) => Promise<string | null>;
}

const PieceContext = createContext<PieceContextValue | null>(null);
const paintCache = new Map<string, string>();

export function PieceProvider({ children }: { children: ReactNode }) {
  const [pieces, setPieces] = useState<Map<string, ParsedPiece>>(new Map());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const next = new Map<string, ParsedPiece>();
      await Promise.all(
        PIECE_FILES.map(async (file) => {
          const response = await fetch(pieceUrl(file));
          if (!response.ok) return;
          next.set(file, parseSvg(file, await response.text()));
        }),
      );
      if (!active) return;
      setPieces(next);
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<PieceContextValue>(() => {
    return {
      ready,
      pieces,
      paint: async (file, request, crop = false) => {
        const piece = pieces.get(file);
        if (!piece?.image?.href) return null;
        const key = `${file}|${request.mode}|${request.fill}|${request.secondary}|${request.borderPx}|${request.gold}|${crop}`;
        const cached = paintCache.get(key);
        if (cached) return cached;
        const painted = await paintPng(piece.image.href, request);
        const canvas = crop ? cropToAlpha(painted) : painted;
        const url = await canvasUrl(canvas);
        paintCache.set(key, url);
        return url;
      },
    };
  }, [pieces, ready]);

  return <PieceContext.Provider value={value}>{children}</PieceContext.Provider>;
}

export function usePieces(): PieceContextValue {
  const value = useContext(PieceContext);
  if (!value) throw new Error("Piezas no disponibles");
  return value;
}
