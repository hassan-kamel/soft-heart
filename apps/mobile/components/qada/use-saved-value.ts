import { useMemo, useRef, useState } from 'react';
import { createLatestSave } from '../../lib/latest-save';

/** A value that moves at once under quick taps while it is being stored. */
export function useSavedValue<T>(
  stored: T,
  save: (value: T) => Promise<unknown>,
): [T, (value: T) => void] {
  const [draft, setDraft] = useState<{ value: T } | null>(null);
  const latest = useRef(save);
  latest.current = save;
  const request = useMemo(
    () => createLatestSave((value: T) => latest.current(value)),
    [],
  );
  return [
    draft ? draft.value : stored,
    (value) => {
      setDraft({ value });
      // Stored or failed, the stored value is the truth again.
      void request(value).then(() => setDraft(null));
    },
  ];
}
