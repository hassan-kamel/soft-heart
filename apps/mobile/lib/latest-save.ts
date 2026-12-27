/**
 * Saves a value that is tapped faster than it can be stored: one save at a
 * time, and only the newest one next. Resolves when nothing is waiting:
 * true when stored, false when a save failed.
 */
export function createLatestSave<T>(
  save: (value: T) => Promise<unknown>,
): (value: T) => Promise<boolean> {
  let waiting: { value: T } | null = null;
  let running: Promise<boolean> | null = null;

  async function run(): Promise<boolean> {
    try {
      while (waiting) {
        const { value } = waiting;
        waiting = null;
        await save(value);
      }
      return true;
    } catch {
      waiting = null;
      return false;
    } finally {
      running = null;
    }
  }

  return (value) => {
    waiting = { value };
    return (running ??= run());
  };
}
