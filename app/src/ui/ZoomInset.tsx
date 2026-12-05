import type { ReactNode } from "react";

export function ZoomInset({ children }: { children: ReactNode }) {
  return (
    <div className="zoom-inset" aria-hidden="true">
      <div className="zoom-crop">{children}</div>
    </div>
  );
}
