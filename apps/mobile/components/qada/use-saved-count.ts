import { useMemo, useRef, useState } from 'react';
import { createLatestSave } from '../../lib/latest-save';

/** A count that moves at once under quick taps while it is being stored. */
export function useSavedCount(
  stored: number,
  save: (count: number) => Promise<unknown>,
): [number, (count: number) => void] {
  const [draft, setDraft] = useState<number | null>(null);
  const latest = useRef(save);
  latest.current = save;
  const request = useMemo(() => createLatestSave((n) => latest.current(n)), []);
  return [
    draft ?? stored,
    (count) => {
      setDraft(count);
      // Stored or failed, the stored number is the truth again.
      void request(count).then(() => setDraft(null));
    },
  ];
}
