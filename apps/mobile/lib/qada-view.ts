import {
  QADA_COUNT_MAX,
  FARD_KEYS,
  isPrayed,
  type FardStatus,
} from '@good-heart/core';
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
