import {
  DEFAULT_PUBERTY_AGE,
  QADA_LIMITS,
  QADA_PACES,
  estimateOwed,
  maxCommittedMonths,
  type Gender,
  type QadaAnswers,
} from '@good-heart/core';
import type { QadaPlan } from './types';

/** The first questions as plain state: which step, and what was answered. */

/** A new install, an install that had no questions yet, or answering again. */
export type FlowKind = 'new' | 'update' | 'again';

export type Step =
  | 'welcome'
  | 'intro'
  | 'gender'
  | 'age'
  | 'since'
  | 'before'
  | 'plan'
  | 'finish'
  | 'none';

export type FlowState = {
  kind: FlowKind;
  step: Step;
  gender: Gender | null;
  age: number;
  pubertyAge: number;
  years: number;
  months: number;
  prayersBefore: number | null;
  pace: number;
};

const FIRST_STEP: Record<FlowKind, Step> = {
  new: 'welcome',
  update: 'intro',
  again: 'gender',
};
const ORDER: readonly Step[] = [
  'welcome',
  'intro',
  'gender',
  'age',
  'since',
  'before',
  'plan',
  'finish',
];
const QUESTIONS: readonly Step[] = ['gender', 'age', 'since', 'before', 'plan'];
/** Where the age control starts; the person moves it to their own. */
const START_AGE = 25;

/** The stored answers and pace, when answering again. */
export type FlowFrom = QadaAnswers & { pace: number | null };

export function startFlow(kind: FlowKind, from?: FlowFrom): FlowState {
  return {
    kind,
    step: FIRST_STEP[kind],
    gender: from?.gender ?? null,
    age: from?.age ?? START_AGE,
    pubertyAge: from?.pubertyAge ?? DEFAULT_PUBERTY_AGE,
    years: Math.floor((from?.committedMonths ?? 0) / 12),
    months: (from?.committedMonths ?? 0) % 12,
    prayersBefore: from?.prayersBefore ?? null,
    pace: from?.pace ?? QADA_PACES[0],
  };
}

function clamp(value: number, [min, max]: readonly [number, number]): number {
  return Math.min(max, Math.max(min, value));
}

/** Applies an answer and keeps every number possible with the others. */
export function answer(s: FlowState, patch: Partial<FlowState>): FlowState {
  const merged = { ...s, ...patch };
  const age = clamp(merged.age, QADA_LIMITS.age);
  const pubertyAge = clamp(merged.pubertyAge, QADA_LIMITS.pubertyAge);
  const maxYears = maxCommittedMonths(age, pubertyAge) / 12;
  const years = clamp(merged.years, [0, maxYears]);
  return {
    ...merged,
    age,
    pubertyAge,
    years,
    months: years >= maxYears ? 0 : clamp(merged.months, [0, 11]),
    pace: clamp(merged.pace, QADA_LIMITS.pace),
  };
}

export function canContinue(s: FlowState): boolean {
  if (s.step === 'gender') return s.gender !== null;
  if (s.step === 'before') return s.prayersBefore !== null;
  return true;
}

export function toAnswers(s: FlowState): QadaAnswers {
  if (s.gender === null || s.prayersBefore === null)
    throw new Error('questions not answered');
  return {
    gender: s.gender,
    age: s.age,
    pubertyAge: s.pubertyAge,
    committedMonths: s.years * 12 + s.months,
    prayersBefore: s.prayersBefore,
  };
}

/** `made`: make-ups that already count, when answering again. */
export function next(s: FlowState, made = 0): FlowState {
  if (!canContinue(s)) return s;
  if (s.step === 'before' && owedAfter(s, made) === 0)
    return { ...s, step: 'none' };
  return { ...s, step: ORDER[ORDER.indexOf(s.step) + 1] ?? s.step };
}

/** What the answers leave to make up. */
export function owedAfter(s: FlowState, made: number): number {
  return Math.max(0, estimateOwed(toAnswers(s)) - made);
}

/** True when going on from this step stores the answers. */
export function savesOnNext(s: FlowState, made = 0): boolean {
  return s.step === 'plan' || next(s, made).step === 'none';
}

/** The step before, or null on the first one: leave the flow. */
export function back(s: FlowState): FlowState | null {
  if (s.step === FIRST_STEP[s.kind]) return null;
  if (s.step === 'none') return { ...s, step: 'before' };
  return { ...s, step: ORDER[ORDER.indexOf(s.step) - 1] ?? s.step };
}

export function progress(s: FlowState): { step: number; of: number } | null {
  const at = QUESTIONS.indexOf(s.step);
  return at < 0 ? null : { step: at + 1, of: QUESTIONS.length };
}

export type Gate = 'loading' | 'error' | 'questions' | 'app';

/**
 * What the app shows. Only a plan read as missing opens the questions: after
 * a failed read they could overwrite one that is there.
 */
export function gateFor(p: {
  loading: boolean;
  error: string | null;
  plan: QadaPlan | null | undefined;
}): Gate {
  if (p.plan) return 'app';
  if (p.error) return 'error';
  if (p.plan === undefined) return 'loading';
  return 'questions';
}
