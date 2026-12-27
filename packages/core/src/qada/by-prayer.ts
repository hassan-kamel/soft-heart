import { FARD_KEYS, type FardKey } from '../scoring/config.js';

/** One number for each prayer. */
export type PerPrayer = Record<FardKey, number>;

export type PrayerNumbers = { owed: number; madeUp: number; left: number };

export type QadaTally = {
  /** estimate + adjustment, before it is split. May be negative. */
  base: number;
  corrections: PerPrayer;
  missed: PerPrayer;
  madeUp: PerPrayer;
  /** Older make-ups saved without a prayer. */
  unassigned: number;
};

export function perPrayer(value: (key: FardKey) => number): PerPrayer {
  return {
    fajr: value('fajr'),
    dhuhr: value('dhuhr'),
    asr: value('asr'),
    maghrib: value('maghrib'),
    isha: value('isha'),
  };
}

const sum = (n: PerPrayer) =>
  FARD_KEYS.reduce((total, key) => total + n[key], 0);

/** The five add up to `total`; any remainder goes to the first prayers. */
export function splitEvenly(total: number): PerPrayer {
  const each = Math.floor(total / FARD_KEYS.length);
  const rest = total - each * FARD_KEYS.length;
  return perPrayer((key) => each + (FARD_KEYS.indexOf(key) < rest ? 1 : 0));
}

/** The most left; between equals, the earlier in the day. Null when none is left. */
export function mostLeft(left: PerPrayer): FardKey | null {
  const most = Math.max(...FARD_KEYS.map((key) => left[key]));
  return most > 0 ? FARD_KEYS.find((key) => left[key] === most)! : null;
}

/** `mostLeft` when it leads every other prayer by more than `pace`, else null. */
export function standsOut(left: PerPrayer, pace: number): FardKey | null {
  const most = mostLeft(left);
  if (!most) return null;
  const leads = FARD_KEYS.every(
    (key) => key === most || left[most] - left[key] > pace,
  );
  return leads ? most : null;
}

/** Takes everything below zero off the prayers with the most left, one at a time. */
function level(raw: PerPrayer): PerPrayer {
  const out = perPrayer((key) => Math.max(0, raw[key]));
  let surplus = FARD_KEYS.reduce((n, key) => n + Math.max(0, -raw[key]), 0);
  for (let key = mostLeft(out); surplus > 0 && key; key = mostLeft(out)) {
    out[key] -= 1;
    surplus -= 1;
  }
  return out;
}

/** What each prayer owes, and what is left of it before a surplus moves. */
function beforeLevel(tally: QadaTally): { owed: PerPrayer; raw: PerPrayer } {
  const share = splitEvenly(tally.base);
  const shared = splitEvenly(tally.unassigned);
  const owed = perPrayer(
    (key) => share[key] + tally.corrections[key] + tally.missed[key],
  );
  const raw = perPrayer((key) => owed[key] - tally.madeUp[key] - shared[key]);
  return { owed, raw };
}

/** The five `left` always add up to what is left in total. */
export function numbersByPrayer(
  tally: QadaTally,
): Record<FardKey, PrayerNumbers> {
  const { owed, raw } = beforeLevel(tally);
  const left = level(raw);
  const numbers = (key: FardKey): PrayerNumbers => ({
    owed: owed[key],
    madeUp: Math.max(0, owed[key] - left[key]),
    left: left[key],
  });
  return {
    fajr: numbers('fajr'),
    dhuhr: numbers('dhuhr'),
    asr: numbers('asr'),
    maghrib: numbers('maghrib'),
    isha: numbers('isha'),
  };
}

/** Corrections that make what is left exactly `left`. */
export function correctionsFor(tally: QadaTally, left: PerPrayer): PerPrayer {
  const { raw } = beforeLevel(tally);
  return perPrayer((key) => tally.corrections[key] + left[key] - raw[key]);
}

/** The same prayers at a new total, the difference spread evenly. */
export function spreadTotal(left: PerPrayer, total: number): PerPrayer {
  const change = splitEvenly(total - sum(left));
  return level(perPrayer((key) => left[key] + change[key]));
}
