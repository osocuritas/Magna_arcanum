export function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function soberMode(): boolean {
  return document.documentElement.dataset.sober === "true";
}

function arm(node: HTMLElement, cls: string): void {
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
  const done = () => node.classList.remove(cls);
  node.addEventListener("animationend", done, { once: true });
  window.setTimeout(done, 420);
}

export function playMotion(node: HTMLElement | null, name: "stamp" | "deal" | "ash"): Promise<void> {
  if (!node || reducedMotion()) return Promise.resolve();
  if (name === "stamp") {
    const table = node.closest(".card-table") ?? document.querySelector(".card-table");
    const rune = table?.querySelector(".rune-circle");
    const seal = document.querySelector(".save-seal");
    if (seal instanceof HTMLElement) arm(seal, "motion-stamp");
    if (rune instanceof HTMLElement) arm(rune, "motion-pulse");
    return new Promise((resolve) => window.setTimeout(resolve, soberMode() ? 140 : 400));
  }
  const cls = `motion-${name}`;
  arm(node, cls);
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    node.addEventListener("animationend", done, { once: true });
    window.setTimeout(done, soberMode() ? 140 : 420);
  });
}
