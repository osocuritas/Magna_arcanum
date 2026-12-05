import { reducedMotion } from "./motion.ts";

export function flyTo(from: HTMLElement, to: HTMLElement): Promise<void> {
  if (reducedMotion()) return Promise.resolve();
  const start = from.getBoundingClientRect();
  const end = to.getBoundingClientRect();
  const ghost = from.cloneNode(true);
  if (!(ghost instanceof HTMLElement)) return Promise.resolve();
  ghost.style.position = "fixed";
  ghost.style.left = `${start.left}px`;
  ghost.style.top = `${start.top}px`;
  ghost.style.width = `${start.width}px`;
  ghost.style.height = `${start.height}px`;
  ghost.style.margin = "0";
  ghost.style.pointerEvents = "none";
  ghost.style.zIndex = "80";
  document.body.appendChild(ghost);
  const dx = end.left + end.width / 2 - (start.left + start.width / 2);
  const dy = end.top + end.height / 2 - (start.top + start.height / 2);
  const animation = ghost.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.18)`, opacity: 0.15 },
    ],
    { duration: 350, easing: "ease-in" },
  );
  const done = () => ghost.remove();
  return animation.finished.then(done, done);
}
