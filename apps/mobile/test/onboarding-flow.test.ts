import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { QadaAnswers } from '@good-heart/core';
import { copy } from '../lib/copy';
import { setLocale } from '../lib/i18n/locale-store';
import {
  answer,
  back,
  canContinue,
  gateFor,
  next,
  progress,
  savesOnNext,
  startFlow,
  toAnswers,
  type FlowState,
  type Step,
} from '../lib/onboarding-flow';
import type { QadaPlan } from '../lib/types';

afterEach(() => setLocale('ar'));

const man: QadaAnswers = {
  gender: 'man',
  age: 28,
  pubertyAge: 14,
  committedMonths: 40,
  prayersBefore: 2,
};

/** Answers the current step the way a person would, then presses Next. */
function walk(state: FlowState): Step[] {
  const seen: Step[] = [state.step];
  let s = state;
  while (s.step !== 'finish' && s.step !== 'none') {
    if (s.step === 'gender') s = answer(s, { gender: 'man' });
    if (s.step === 'before') s = answer(s, { prayersBefore: 2 });
    s = next(s);
    seen.push(s.step);
  }
  return seen;
}

test('a new install walks through every step', () => {
  assert.deepEqual(walk(startFlow('new')), [
    'welcome',
    'intro',
    'gender',
    'age',
    'since',
    'before',
    'plan',
    'finish',
  ]);
});

test('an update starts at the reason, and again starts at gender', () => {
  assert.equal(startFlow('update').step, 'intro');
  const again = startFlow('again', man);
  assert.equal(again.step, 'gender');
  assert.equal(again.age, 28);
  assert.equal(again.years, 3);
  assert.equal(again.months, 4);
  assert.deepEqual(toAnswers(again), man);
});

test('nothing is preselected where the answer is personal', () => {
  const s = startFlow('new');
  assert.equal(s.gender, null);
  assert.equal(s.prayersBefore, null);
  assert.equal(canContinue({ ...s, step: 'gender' }), false);
  assert.equal(canContinue({ ...s, step: 'before' }), false);
  assert.equal(canContinue({ ...s, step: 'before', prayersBefore: 0 }), true);
  assert.equal(s.pubertyAge, 14);
  assert.equal(s.pace, 1);
  assert.equal(next({ ...s, step: 'gender' }).step, 'gender');
});

test('praying all five before skips the plan', () => {
  const s = answer(
    { ...startFlow('new'), step: 'before', gender: 'man' },
    { prayersBefore: 5 },
  );
  assert.equal(next(s).step, 'none');
});

test('answering again skips the plan when it is all made up already', () => {
  const s: FlowState = { ...startFlow('again', man), step: 'before' };
  const short = answer(s, { years: 13, months: 11 });
  assert.equal(next(s, 11_000).step, 'plan');
  assert.equal(next(short, 11_000).step, 'none');
  assert.equal(savesOnNext(short, 11_000), true);
});

test('no time before the commitment skips the plan', () => {
  const s = answer(
    { ...startFlow('new'), step: 'before', gender: 'woman' },
    { age: 20, years: 6, prayersBefore: 0 },
  );
  assert.equal(next(s).step, 'none');
});

test('commitment never passes the years since puberty', () => {
  const s = answer(startFlow('new'), {
    age: 20,
    pubertyAge: 14,
    years: 9,
    months: 5,
  });
  assert.equal(s.years, 6);
  assert.equal(s.months, 0);
  const younger = answer(s, { age: 18 });
  assert.equal(younger.years, 4);
  assert.equal(answer(s, { age: 10 }).years, 0);
});

test('every number stays inside its limits', () => {
  const s = answer(startFlow('new'), {
    age: 300,
    pubertyAge: 2,
    months: 40,
    pace: 50,
  });
  assert.equal(s.age, 100);
  assert.equal(s.pubertyAge, 9);
  assert.equal(s.months, 11);
  assert.equal(s.pace, 20);
});

test('back leaves only from the first step', () => {
  assert.equal(back(startFlow('new')), null);
  assert.equal(back(startFlow('update')), null);
  assert.equal(back(startFlow('again', man)), null);
  const at = (step: Step) => back({ ...startFlow('new'), step })?.step;
  assert.equal(at('intro'), 'welcome');
  assert.equal(at('gender'), 'intro');
  assert.equal(at('plan'), 'before');
  assert.equal(at('finish'), 'plan');
  assert.equal(at('none'), 'before');
});

test('the plan is saved when it is confirmed, or when nothing is owed', () => {
  const s: FlowState = { ...startFlow('new'), gender: 'man', prayersBefore: 2 };
  assert.equal(savesOnNext({ ...s, step: 'before' }), false);
  assert.equal(savesOnNext({ ...s, step: 'plan' }), true);
  assert.equal(savesOnNext({ ...s, step: 'before', prayersBefore: 5 }), true);
});

test('progress counts the five questions', () => {
  const at = (step: Step) => progress({ ...startFlow('new'), step });
  assert.equal(at('welcome'), null);
  assert.deepEqual(at('gender'), { step: 1, of: 5 });
  assert.deepEqual(at('plan'), { step: 5, of: 5 });
  assert.equal(at('finish'), null);
});

test('gate shows an error, not the questions, when loading fails', () => {
  assert.equal(
    gateFor({ loading: false, error: 'x', plan: undefined }),
    'error',
  );
  assert.equal(
    gateFor({ loading: true, error: null, plan: undefined }),
    'loading',
  );
  assert.equal(
    gateFor({ loading: false, error: null, plan: null }),
    'questions',
  );
  // A plan already loaded, then a failed refresh.
  const plan = { remaining: 3 } as QadaPlan;
  assert.equal(gateFor({ loading: false, error: 'x', plan }), 'app');
});

test('counts and lengths read naturally', () => {
  assert.deepEqual([1, 2, 3, 11, 25].map(copy.qadaCount), [
    'فائتة واحدة',
    'فائتتان',
    '3 فوائت',
    '11 فائتة',
    '25 فائتة',
  ]);
  const length = copy.planLengthText;
  assert.equal(length(2, 2), 'سنتان وشهران');
  assert.equal(length(1, 4), 'سنة و4 شهور');
  assert.equal(length(6, 7), '6 سنوات و7 شهور');
  assert.equal(length(11, 0), '11 سنة');
  assert.equal(length(0, 11), '11 شهرًا');
  assert.equal(length(0, 1), 'شهر');
  setLocale('en');
  assert.equal(copy.planLengthText(1, 4), '1 year and 4 months');
  assert.equal(copy.planLengthText(0, 1), '1 month');
});

test('answering again starts from the pace already chosen', () => {
  assert.equal(startFlow('again', { ...man, pace: 5 }).pace, 5);
  assert.equal(startFlow('again', { ...man, pace: null }).pace, 1);
  assert.equal(startFlow('new').pace, 1);
});
