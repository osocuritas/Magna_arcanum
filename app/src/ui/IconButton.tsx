import type { ButtonHTMLAttributes, ReactNode } from "react";
import { withShortcut } from "./hint.ts";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  shortcut?: string;
  variant?: "ghost" | "secondary" | "danger";
  children: ReactNode;
}

export function IconButton({ label, shortcut, variant = "ghost", className, type = "button", children, title, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      className={["icon-button", "btn", `btn-${variant}`, className].filter(Boolean).join(" ")}
      aria-label={label}
      title={withShortcut(title ?? label, shortcut)}
      {...rest}
    >
      {children}
    </button>
  );
}
