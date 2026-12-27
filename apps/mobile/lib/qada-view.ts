import {
  QADA_COUNT_MAX,
  FARD_KEYS,
  isPrayed,
  mostLeft,
  perPrayer,
  planLength,
  qadaKey,
  qadaPrayer,
  spreadTotal,
  type DayItems,
  type FardKey,
  type FardStatus,
  type PerPrayer,
  type QadaKey,
} from '@good-heart/core';
import { copy } from './copy';
import { groupedNumber } from './format';
import type { QadaPlan } from './types';

/** What Today shows of the make-up plan, decided apart from the screens. */

/** One prayer's make-ups. */
export type MadeUp = { prayer: FardKey; count: number };

/** What a prayer's card holds today: make-ups of one prayer, its own first. */
export function madeUpWith(qada: DayItems['qada'], slot: FardKey): MadeUp {
  const countOf = (prayer: FardKey) => qada?.[qadaKey(slot, prayer)] ?? 0;
  const prayer = [slot, ...FARD_KEYS].find((key) => countOf(key) > 0) ?? slot;
  return { prayer, count: countOf(prayer) };
}

/** Saves one prayer's make-ups on a card and clears any other there. */
export function cardPatch(
  slot: FardKey,
  made: MadeUp,
): NonNullable<DayItems['qada']> {
  return Object.fromEntries(
    FARD_KEYS.map((prayer) => [
      qadaKey(slot, prayer),
      prayer === made.prayer ? made.count : 0,
    ]),
  );
}

export type QadaButtonState =
  { kind: 'hidden' } | ({ kind: 'offer' | 'logged' } & MadeUp);

/** The make-up button on one prayer's card. */
export function qadaButton(p: {
  plan: QadaPlan | null | undefined;
  slot: FardKey;
  status: FardStatus | null;
  /** Make-ups already logged on this card. */
  made: MadeUp;
  locked: boolean;
}): QadaButtonState {
  const { plan, slot, status, made, locked } = p;
  if (!plan || plan.pace === null || locked) return { kind: 'hidden' };
  if (made.count > 0) return { kind: 'logged', ...made };
  const left = leftByPrayer(plan);
  // Its own prayer while some is left, then the one with the most.
  const prayer = left[slot] > 0 ? slot : mostLeft(left);
  if (!isPrayed(status) || !prayer) return { kind: 'hidden' };
  const count = Math.min(plan.pace, left[prayer], QADA_COUNT_MAX);
  return { kind: 'offer', prayer, count };
}

export function leftByPrayer(plan: QadaPlan): PerPrayer {
  return perPrayer((key) => plan.byPrayer[key].left);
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

/** «الباقي 2,349», or «أتممتها» when nothing is left. */
export function leftText(left: number): string {
  return left > 0 ? copy.qada.leftOf(groupedNumber(left)) : copy.qada.allMade;
}

/** The correction sheet: a total and five prayers that follow each other. */
export type Correction = {
  /** The numbers a new total is spread from. */
  base: PerPrayer;
  total: string;
  each: Record<FardKey, string>;
};

const asText = (n: PerPrayer): Record<FardKey, string> => ({
  fajr: String(n.fajr),
  dhuhr: String(n.dhuhr),
  asr: String(n.asr),
  maghrib: String(n.maghrib),
  isha: String(n.isha),
});

const sumOf = (n: PerPrayer) =>
  FARD_KEYS.reduce((total, key) => total + n[key], 0);

function readEach(each: Record<FardKey, string>): PerPrayer | null {
  if (FARD_KEYS.some((key) => readCount(each[key]) === null)) return null;
  return perPrayer((key) => readCount(each[key]) ?? 0);
}

export function openCorrection(left: PerPrayer): Correction {
  return { base: left, total: String(sumOf(left)), each: asText(left) };
}

/**
 * Always spread from `base`, never from the last digit's result: on the way
 * to 500 the total is 5, which would flatten the five.
 */
export function typeTotal(c: Correction, text: string): Correction {
  const total = readCount(text);
  const each = total === null ? c.each : asText(spreadTotal(c.base, total));
  return { base: c.base, total: text, each };
}

export function typePrayer(
  c: Correction,
  key: FardKey,
  text: string,
): Correction {
  const each = { ...c.each, [key]: text };
  const left = readEach(each);
  if (!left) return { base: c.base, total: '', each };
  return { base: left, total: String(sumOf(left)), each };
}

/** Null when a field is empty or wrong, or the total is past REMAINING_MAX. */
export function readCorrection(c: Correction): PerPrayer | null {
  return readCount(c.total) === null ? null : readEach(c.each);
}

/** One row in the extras sheet and in manual entry. */
export type ExtraRow = { key: QadaKey; prayer: FardKey | null; count: number };

/**
 * The day's extra make-ups, a row for each prayer. An extra that an older
 * version saved without a prayer has its own row first, and keeps it at 0.
 */
export function extraRows(
  qada: DayItems['qada'],
  opened: DayItems['qada'],
): ExtraRow[] {
  const unassigned = (qada?.extra ?? 0) > 0 || (opened?.extra ?? 0) > 0;
  return EXTRA_KEYS.filter((key) => key !== 'extra' || unassigned).map(
    (key) => ({ key, prayer: qadaPrayer(key), count: qada?.[key] ?? 0 }),
  );
}

const EXTRA_KEYS: readonly QadaKey[] = [
  'extra',
  ...FARD_KEYS.map((prayer) => qadaKey('extra', prayer)),
];

/** Make-ups logged outside the prayers today. */
export function extrasTotal(qada: DayItems['qada']): number {
  return EXTRA_KEYS.reduce((sum, key) => sum + (qada?.[key] ?? 0), 0);
}

/**
 * What manual entry saves. Its draft can be older than the make-ups logged on
 * Today since, so it sends only the extra ones that were changed here.
 */
export function manualPatch(draft: DayItems, from: DayItems): DayItems {
  const { qada, ...rest } = draft;
  const changed = EXTRA_KEYS.filter(
    (key) => (qada?.[key] ?? 0) !== (from.qada?.[key] ?? 0),
  );
  if (changed.length === 0) return rest;
  return {
    ...rest,
    qada: Object.fromEntries(changed.map((key) => [key, qada?.[key] ?? 0])),
  };
}
