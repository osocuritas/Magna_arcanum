import { useCallback, useRef, useState } from "react";
import { useLibrary } from "../library/LibraryContext.tsx";
import type { Card } from "../model/types.ts";
import { CardFace } from "../render/CardFace.tsx";
import { captureCard } from "./capture.ts";

export function useCardCapture() {
  const library = useLibrary();
  const readyRef = useRef<(() => void) | null>(null);
  const [job, setJob] = useState<{ card: Card; imageUrl: string | null } | null>(null);

  const capture = useCallback((card: Card, imageUrl: string | null) => {
    return new Promise<string>((resolve, reject) => {
      readyRef.current = () => {
        const node = document.querySelector("#export-host [data-card-face]");
        if (!(node instanceof HTMLElement)) {
          reject(new Error("No se pudo preparar la carta"));
          return;
        }
        void captureCard(node).then(resolve, reject);
      };
      setJob({ card, imageUrl });
    });
  }, []);

  const clear = useCallback(() => setJob(null), []);

  const host = (
    <div id="export-host" className="export-host">
      {job && (
        <CardFace
          key={job.card.id}
          card={job.card}
          library={library.snapshot}
          fontFamily={library.fontFamily}
          imageUrl={job.imageUrl}
          onReady={() => readyRef.current?.()}
        />
      )}
    </div>
  );

  return { capture, clear, host };
}
