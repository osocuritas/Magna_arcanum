import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "./Button.tsx";

interface ToastAction {
  label: string;
  run: () => Promise<void> | void;
}

interface ToastItem {
  id: string;
  message: string;
  action?: ToastAction;
}

interface ToastApi {
  undo: (message: string, restore: () => Promise<void> | void) => void;
  show: (message: string, action?: ToastAction) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, number>());

  const dismiss = (id: string) => {
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
    setToasts((current) => current.filter((item) => item.id !== id));
  };

  const push = (message: string, action?: ToastAction) => {
    const id = crypto.randomUUID();
    timers.current.set(id, window.setTimeout(() => dismiss(id), 6000));
    setToasts((current) => [...current, { id, message, action }]);
  };

  useEffect(() => () => {
    for (const timer of timers.current.values()) window.clearTimeout(timer);
  }, []);

  const api = useMemo<ToastApi>(() => ({
    undo: (message, restore) => push(message, { label: "Deshacer", run: restore }),
    show: (message, action) => push(message, action),
  }), []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast" role="status">
            <span>{toast.message}</span>
            {toast.action && (
              <Button variant="ghost" onClick={() => { void toast.action?.run(); dismiss(toast.id); }}>{toast.action.label}</Button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useUndo(): ToastApi["undo"] {
  const api = useContext(ToastContext);
  if (!api) throw new Error("Falta el aviso");
  return api.undo;
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("Falta el aviso");
  return api;
}
