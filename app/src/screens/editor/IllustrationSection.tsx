import { useRef } from "react";
import { Button } from "../../ui/Button.tsx";

interface IllustrationSectionProps {
  hasImage: boolean;
  onFile: (file: File) => void;
  onClear: () => void;
}

export function IllustrationSection({ hasImage, onFile, onClear }: IllustrationSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div data-field="image">
      <div className="row">
        <Button onClick={() => inputRef.current?.click()}>Elegir imagen…</Button>
        {hasImage && <Button variant="ghost" onClick={onClear}>Quitar</Button>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <p className="muted">También puedes soltar la imagen sobre la carta.</p>
    </div>
  );
}
