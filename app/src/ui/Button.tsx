import type { ButtonHTMLAttributes, ReactNode } from "react";
import { withShortcut } from "./hint.ts";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  shortcut?: string;
  children: ReactNode;
}

export function Button({ variant = "secondary", shortcut, title, className, type = "button", children, ...rest }: ButtonProps) {
  const label = typeof children === "string" ? children : undefined;
  return (
    <button
      type={type}
      className={["btn", `btn-${variant}`, className].filter(Boolean).join(" ")}
      title={withShortcut(title ?? label, shortcut)}
      {...rest}
    >
      {children}
    </button>
  );
}
