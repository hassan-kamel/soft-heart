/**
 * Holds celebrations while a sheet is open. Both are native pop-ups, and an
 * iPhone refuses to open a second one over the first, or while the first is
 * still sliding away: the celebration would be lost.
 */
export const AFTER_CLOSE_MS = 500;

let open = 0;
const listeners = new Set<() => void>();

function change(by: number): void {
  open += by;
  listeners.forEach((listener) => listener());
}

/** Call when a sheet opens; call the result once it closes. */
export function holdCelebrations(): () => void {
  let released = false;
  change(1);
  return () => {
    if (released) return;
    released = true;
    setTimeout(() => change(-1), AFTER_CLOSE_MS);
  };
}

export const celebrationsHeld = (): boolean => open > 0;

export function onHoldChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
