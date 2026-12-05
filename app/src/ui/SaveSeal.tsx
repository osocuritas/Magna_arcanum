interface SaveSealProps {
  dirty: boolean;
  pending?: boolean;
  onSave?: () => void;
  form?: string;
}

export function SaveSeal({ dirty, pending = false, onSave, form }: SaveSealProps) {
  const state = pending ? "pending" : dirty ? "dirty" : "clean";
  const label = pending ? "Guardando" : dirty ? "Guardar" : "Guardado";
  return (
    <button
      type={form ? "submit" : "button"}
      form={form}
      className={`save-seal is-${state}`}
      disabled={!dirty || pending}
      aria-label={label}
      title={dirty ? "Guardar (Ctrl+S)" : "No hay cambios"}
      onClick={form ? undefined : onSave}
    >
      <svg className="save-seal-wax" viewBox="0 0 32 36" aria-hidden="true">
        <path d="M16 1.5c6.2 0 10.5 4.3 10.5 9.8 0 3.3-1.5 5.6-2.7 7.4-.7 1-1.1 2-.8 3 .5 1.7 2.4 2.3 2.4 4.4 0 1.3-2.6 2.6-4.6 2.3-1.1 2.6-2.6 4.6-4.8 4.6s-3.7-2-4.8-4.6c-2 .3-4.6-1-4.6-2.3 0-2.1 1.9-2.7 2.4-4.4.3-1-.1-2-.8-3C7 16.9 5.5 14.6 5.5 11.3 5.5 5.8 9.8 1.5 16 1.5z" />
        <circle cx="16" cy="12.2" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      <span>{label}</span>
    </button>
  );
}
