import {
  QADA_COUNT_MAX,
  FARD_KEYS,
  isPrayed,
  planLength,
  type DayItems,
  type FardStatus,
} from '@good-heart/core';
import { copy } from './copy';
import type { QadaPlan } from './types';

/** What Today shows of the make-up plan, decided apart from the screens. */

export type QadaButtonState =
  | { kind: 'hidden' }
  | { kind: 'offer'; add: number }
  | { kind: 'logged'; count: number };

/** The make-up button on one prayer's card. */
export function qadaButton(p: {
  plan: QadaPlan | null | undefined;
  status: FardStatus | null;
  /** Make-ups already logged with this prayer. */
  count: number;
  locked: boolean;
}): QadaButtonState {
  const { plan, status, count, locked } = p;
  if (!plan || plan.pace === null || locked) return { kind: 'hidden' };
  if (count > 0) return { kind: 'logged', count };
  if (!isPrayed(status) || plan.remaining === 0) return { kind: 'hidden' };
  return {
    kind: 'offer',
    add: Math.min(plan.pace, plan.remaining, QADA_COUNT_MAX),
  };
}

export function qadaCardKind(
  plan: QadaPlan | null | undefined,
): 'hidden' | 'active' | 'finished' {
  if (!plan || plan.pace === null) return 'hidden';
  if (plan.finishedDate === null) return 'active';
  return plan.finishedDate === plan.today ? 'finished' : 'hidden';
}

/** Today's share of the plan. The last day asks only for what is left. */
export function qadaToday(plan: QadaPlan) {
  const done = plan.madeUpToday;
  const share = (plan.pace ?? 0) * FARD_KEYS.length;
  const target = Math.min(share, done + plan.remaining);
  return {
    done,
    target,
    left: Math.max(0, target - done),
    beyond: Math.max(0, done - target),
    percent: target > 0 ? Math.min(100, (done / target) * 100) : 100,
  };
}

/** Undoing and logging the last one again does not celebrate twice. */
export function shouldCelebrateQada(p: {
  finished: boolean;
  date: string;
  celebratedOn: string | null;
}): boolean {
  return p.finished && p.celebratedOn !== p.date;
}

/** Where Profile's plan row leads: the plan, or the questions to start one. */
export function profileQadaEntry(
  plan: QadaPlan | null | undefined,
): 'plan' | 'start' | 'hidden' {
  if (!plan) return 'hidden';
  return plan.pace === null ? 'start' : 'plan';
}

/** The most a person can say is left: 100 years of five prayers a day. */
export const REMAINING_MAX = 200_000;

/** How long the plan takes: days within the first month, then months and years. */
export function lengthText(days: number): string {
  if (days < 30) return copy.daysCount(days);
  const { years, months } = planLength(days);
  return copy.planLengthText(years, months);
}

/** Digits from an Arabic or Persian keyboard as 0 to 9; the rest unchanged. */
export function latinDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** A whole number as typed, in either set of digits, or null. */
export function readCount(text: string): number | null {
  const digits = latinDigits(text).replace(/[\s,\u060c\u066c]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return value <= REMAINING_MAX ? value : null;
}

/**
 * What manual entry saves. Its draft can be older than the make-ups logged on
 * Today since, so it sends only the extra ones, and only when changed here.
 */
export function manualPatch(draft: DayItems, from: DayItems): DayItems {
  const { qada, ...rest } = draft;
  const extra = qada?.extra ?? 0;
  if (extra === (from.qada?.extra ?? 0)) return rest;
  return { ...rest, qada: { extra } };
}
