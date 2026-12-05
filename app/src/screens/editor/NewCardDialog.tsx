import { useState } from "react";
import { useLibrary } from "../../library/LibraryContext.tsx";
import { Dialog } from "../../ui/Dialog.tsx";
import { reducedMotion, soberMode } from "../../ui/motion.ts";
import { Sigil } from "../../ui/Wordmark.tsx";

interface NewCardDialogProps {
  open: boolean;
  onClose: () => void;
  onChoose: (typeId: string) => void;
}

export function NewCardDialog({ open, onClose, onChoose }: NewCardDialogProps) {
  const library = useLibrary();
  const [turning, setTurning] = useState<string | null>(null);
  const choose = (typeId: string) => {
    if (turning) return;
    if (reducedMotion() || soberMode()) {
      onChoose(typeId);
      return;
    }
    setTurning(typeId);
    window.setTimeout(() => {
      setTurning(null);
      onChoose(typeId);
    }, 300);
  };
  return (
    <Dialog open={open} title="Nueva carta" onClose={onClose} wide>
      <p className="muted">Elige el tipo. La carta nace boca abajo y cae sobre la mesa.</p>
      <div className="card-backs">
        {library.snapshot.cardTypes.map((type) => (
          <button key={type.id} type="button" className={turning === type.id ? "card-back is-turning" : "card-back"} onClick={() => choose(type.id)}>
            <Sigil size={46} />
            <span>{type.name}</span>
          </button>
        ))}
      </div>
      {library.snapshot.cardTypes.length === 0 && <p className="warning">Antes hace falta una plantilla.</p>}
    </Dialog>
  );
}
