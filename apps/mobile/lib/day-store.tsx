import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { QadaAnswers } from '@good-heart/core';
import { AppState } from 'react-native';
import { createBackupScheduler } from './backup-scheduler';
import { copy } from './copy';
import { addDaysIso } from './format';
import { setWomanCopy } from './i18n/woman-copy';
import {
  LocalError,
  catchUp,
  correctQadaRemaining,
  fetchDay,
  fetchJourney,
  fetchMe,
  fetchQadaPlan,
  fetchStreaks,
  fetchToday,
  patchDayItems,
  saveQadaAnswers,
  setQadaPace,
  syncBackupFolder,
} from './local';
import type {
  DayItems,
  DayPatchResult,
  JourneyData,
  MeData,
  PastDay,
  QadaPlan,
  StreaksData,
  TodayDay,
} from './types';

type DayState = {
  day: TodayDay | null;
  me: MeData | null;
  streaks: StreaksData | null;
  journey: JourneyData | null;
  /** Yesterday's sealed day, for the Today card and "عن أمس". */
  yesterday: PastDay | null;
  /** The make-up plan: undefined until read, null before the questions. */
  plan: QadaPlan | null | undefined;
  loading: boolean;
  error: string | null;
  lastSave: DayPatchResult | null;
};

type DayStore = DayState & {
  refresh: () => Promise<void>;
  /** Clear save celebration after the owner has seen it. */
  clearLastSave: () => void;
  /** Save the given items; returns the result or throws a user-facing Error. */
  save: (items: DayItems) => Promise<DayPatchResult>;
  /** Stores the answers to the questions; a null pace when nothing is owed. */
  savePlan: (answers: QadaAnswers, pace: number | null) => Promise<QadaPlan>;
  setPace: (pace: number) => Promise<QadaPlan>;
  correctRemaining: (remaining: number) => Promise<QadaPlan>;
};

const DayContext = createContext<DayStore | null>(null);

function dayFromResult(result: DayPatchResult): TodayDay {
  return {
    date: result.date,
    total: result.total,
    percent: result.percent,
    isPerfect: result.isPerfect,
    tier: result.tier,
    xpEarned: result.xpEarned,
    lockedAt: result.lockedAt,
    items: result.items,
    ...(result.breakdown ? { breakdown: result.breakdown } : {}),
  };
}

/**
 * One owner for today's day, profile, streaks and journey so every Qalb Saleem
 * screen (and the tab badge) shows the same state after a save. Everything
 * lives in the SQLite database on this phone.
 */
/** One scheduler for the app: a burst of saves writes the folder once. */
const backupScheduler = createBackupScheduler({
  run: syncBackupFolder,
  now: () => Date.now(),
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
});

/** Asks for a folder backup soon; call after anything that changes data. */
export function requestBackup(): void {
  backupScheduler.request();
}

/** Writes the folder now, after any run already in progress. */
export function runBackupNow(): Promise<void> {
  return backupScheduler.runNow();
}

export function DayProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DayState>({
    day: null,
    me: null,
    streaks: null,
    journey: null,
    yesterday: null,
    plan: undefined,
    loading: true,
    error: null,
    lastSave: null,
  });
  const dayRef = useRef<TodayDay | null>(null);
  const refreshInFlight = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async () => {
    if (refreshInFlight.current) return refreshInFlight.current;
    setState((s) => ({ ...s, error: null }));
    const run = (async () => {
      try {
        const sealed = await catchUp();
        // Days that closed at midnight changed the record: copy it out.
        if (sealed > 0) requestBackup();
        const [day, me, streaks, journey, plan] = await Promise.all([
          fetchToday(),
          fetchMe(),
          fetchStreaks(),
          fetchJourney(),
          fetchQadaPlan(),
        ]);
        const yesterday = await fetchDay(addDaysIso(day.date, -1)).catch(
          () => null,
        );
        dayRef.current = day;
        setWomanCopy(!me.jamaahExpected);
        setState((s) => ({
          ...s,
          day,
          me,
          streaks,
          journey,
          yesterday,
          plan,
          loading: false,
        }));
      } catch (err) {
        setState((s) => ({
          ...s,
          loading: false,
          error: err instanceof Error ? err.message : copy.saveFailed,
        }));
      } finally {
        refreshInFlight.current = null;
      }
    })();
    refreshInFlight.current = run;
    return run;
  }, []);

  const clearLastSave = useCallback(() => {
    setState((s) => ({ ...s, lastSave: null }));
  }, []);

  const save = useCallback(
    async (items: DayItems) => {
      const current = dayRef.current;
      if (!current) throw new Error(copy.saveFailed);
      try {
        const result = await patchDayItems(current.date, items);
        const day = dayFromResult(result);
        dayRef.current = day;
        const [streaks, journey, plan] = await Promise.all([
          fetchStreaks(),
          fetchJourney(),
          fetchQadaPlan(),
        ]);
        setState((s) => ({
          ...s,
          day,
          streaks,
          journey,
          plan,
          lastSave: result,
          error: null,
        }));
        requestBackup();
        return result;
      } catch (err) {
        if (err instanceof LocalError && err.code === 'day_locked') {
          await refresh();
          throw new Error(copy.dayLocked);
        }
        throw err instanceof Error ? err : new Error(copy.saveFailed);
      }
    },
    [refresh],
  );

  const changePlan = useCallback(
    async (change: () => Promise<QadaPlan>) => {
      const plan = await change();
      requestBackup();
      // A refresh already running may have read the plan before this change.
      await refreshInFlight.current;
      await refresh();
      return plan;
    },
    [refresh],
  );
  const savePlan = useCallback(
    (answers: QadaAnswers, pace: number | null) =>
      changePlan(() => saveQadaAnswers(answers, pace)),
    [changePlan],
  );
  const setPace = useCallback(
    (pace: number) => changePlan(() => setQadaPace(pace)),
    [changePlan],
  );
  const correctRemaining = useCallback(
    (remaining: number) => changePlan(() => correctQadaRemaining(remaining)),
    [changePlan],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Foreground: follow the time zone and seal days that ended while away.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refresh();
      // Leaving the app: write any pending backup now.
      if (next === 'background') void backupScheduler.flush();
    });
    return () => sub.remove();
  }, [refresh]);

  const value = useMemo<DayStore>(
    () => ({
      ...state,
      refresh,
      save,
      clearLastSave,
      savePlan,
      setPace,
      correctRemaining,
    }),
    [state, refresh, save, clearLastSave, savePlan, setPace, correctRemaining],
  );

  return <DayContext.Provider value={value}>{children}</DayContext.Provider>;
}

export function useDay(): DayStore {
  const store = useContext(DayContext);
  if (!store) throw new Error('useDay must be used inside DayProvider');
  return store;
}
