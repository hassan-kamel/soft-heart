import { addDays } from '../calendar/hijri.js';
import { FARD_KEYS } from '../scoring/config.js';

/**
 * The make-up plan: how many past prayers a person owes, from a few answers,
 * and the day they finish at the pace they choose. Everything is an estimate.
 */

export type Gender = 'man' | 'woman';

export type QadaAnswers = {
  gender: Gender;
  age: number;
  pubertyAge: number;
  /** Years and months of praying all five, as months. */
  committedMonths: number;
  /** Prayers a day before that, 0 to 5. */
  prayersBefore: number;
};

export const QADA_LIMITS = {
  age: [7, 100],
  pubertyAge: [9, 18],
  pace: [1, 20],
} as const;

/** Make-ups with each prayer, one card each. */
export const QADA_PACES = [1, 3, 5, 10] as const;
export const DEFAULT_PUBERTY_AGE = 14 as const;

const DAYS_PER_YEAR = 365;
const DAYS_PER_MONTH = 30;
const PRAYERS_PER_DAY = FARD_KEYS.length;
/** Days of the year that count toward the plan. */
const PLAN_DAYS_PER_YEAR = { man: 365, woman: 293 } as const;

export function maxCommittedMonths(age: number, pubertyAge: number): number {
  return Math.max(0, age - pubertyAge) * 12;
}

export function estimateOwed(answers: QadaAnswers): number {
  const { gender, age, pubertyAge, committedMonths, prayersBefore } = answers;
  const committedDays =
    Math.floor(committedMonths / 12) * DAYS_PER_YEAR +
    (committedMonths % 12) * DAYS_PER_MONTH;
  const owedDays = Math.max(
    0,
    (age - pubertyAge) * DAYS_PER_YEAR - committedDays,
  );
  const missedPerDay = Math.max(0, PRAYERS_PER_DAY - prayersBefore);
  return Math.round(
    (owedDays * missedPerDay * PLAN_DAYS_PER_YEAR[gender]) / DAYS_PER_YEAR,
  );
}

export function qadaRemaining(plan: {
  estimate: number;
  adjustment: number;
  missedSince: number;
  madeUpSince: number;
}): number {
  return Math.max(
    0,
    plan.estimate + plan.adjustment + plan.missedSince - plan.madeUpSince,
  );
}

/**
 * The finish date if the plan is kept from today. Today's planned share is
 * counted as still ahead even once logged, so the date holds all day; only
 * what goes beyond the share brings it closer.
 */
export function planFinish(plan: {
  remaining: number;
  madeUpToday: number;
  pace: number;
  gender: Gender;
  today: string;
}): { days: number; date: string } {
  const perDay = plan.pace * PRAYERS_PER_DAY;
  const ahead = plan.remaining + Math.min(plan.madeUpToday, perDay);
  // Integers until the one division, so nothing is rounded twice.
  const days = Math.ceil(
    (ahead * DAYS_PER_YEAR) / (perDay * PLAN_DAYS_PER_YEAR[plan.gender]),
  );
  return { days, date: addDays(plan.today, days) };
}

/** Rounded to whole months, at least 1, as years and months. */
export function planLength(days: number): { years: number; months: number } {
  const months = Math.max(1, Math.round(days / 30.44));
  return { years: Math.floor(months / 12), months: months % 12 };
}
