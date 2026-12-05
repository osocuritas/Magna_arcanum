import { useRef, useState, type DragEvent } from "react";
import { Button } from "./Button.tsx";

interface DropZoneProps {
  label: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}

export function DropZone({ label, hint, accept, multiple = false, onFiles }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (files: FileList | File[] | null) => {
    const list = files ? [...files] : [];
    if (list.length > 0) onFiles(multiple ? list : list.slice(0, 1));
  };
  return (
    <div
      className={over ? "dropzone is-over" : "dropzone"}
      onDragOver={(event: DragEvent) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files);
      }}
    >
      <Button variant="secondary" onClick={() => inputRef.current?.click()}>{label}</Button>
      {hint && <p className="muted">{hint}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          take(event.target.files);
          event.target.value = "";
        }}
      />
    </div>
  );
}
