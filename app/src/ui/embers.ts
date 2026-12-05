import { reducedMotion, soberMode } from "./motion.ts";

export function riseEmbers(anchor: HTMLElement | null): void {
  if (!anchor || reducedMotion() || soberMode()) return;
  const rect = anchor.getBoundingClientRect();
  for (let index = 0; index < 8; index += 1) {
    const dot = document.createElement("i");
    dot.className = "ember";
    dot.style.left = `${rect.left + rect.width * (0.28 + Math.random() * 0.44)}px`;
    dot.style.top = `${rect.top + rect.height * (0.42 + Math.random() * 0.2)}px`;
    dot.style.setProperty("--drift", `${(Math.random() - 0.5) * 40}px`);
    document.body.appendChild(dot);
    window.setTimeout(() => dot.remove(), 400);
  }
}
