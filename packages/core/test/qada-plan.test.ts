import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_PUBERTY_AGE,
  QADA_PACES,
  estimateOwed,
  maxCommittedMonths,
  planFinish,
  planLength,
  qadaRemaining,
  type QadaAnswers,
} from '../src/index.js';

const man: QadaAnswers = {
  gender: 'man',
  age: 28,
  pubertyAge: 14,
  committedMonths: 36,
  prayersBefore: 2,
};
const today = '2026-12-27';

test('the example from the design', () => {
  assert.equal(estimateOwed(man), 12045);
  assert.equal(estimateOwed({ ...man, gender: 'woman' }), 9669);
});

test('nothing owed', () => {
  assert.equal(estimateOwed({ ...man, prayersBefore: 5 }), 0);
  assert.equal(estimateOwed({ ...man, committedMonths: 14 * 12 }), 0);
});

test('never negative', () => {
  assert.equal(estimateOwed({ ...man, age: 10 }), 0);
  assert.equal(estimateOwed({ ...man, committedMonths: 400 }), 0);
  assert.equal(maxCommittedMonths(10, 14), 0);
  assert.equal(maxCommittedMonths(28, 14), 168);
});

test('the four dates, for a man and a woman', () => {
  const expected = [
    [1, 2409, '2033-08-01'],
    [3, 803, '2029-03-09'],
    [5, 482, '2028-04-22'],
    [10, 241, '2027-08-25'],
  ] as const;
  assert.deepEqual(
    expected.map(([pace]) => pace),
    [...QADA_PACES],
  );
  for (const gender of ['man', 'woman'] as const) {
    for (const [pace, days, date] of expected) {
      const remaining = estimateOwed({ ...man, gender });
      assert.deepEqual(
        planFinish({ remaining, madeUpToday: 0, pace, gender, today }),
        { days, date },
        `${gender} ${pace}`,
      );
    }
  }
});

test('the date holds, slips and comes closer', () => {
  const at = (remaining: number, madeUpToday: number, day: string) =>
    planFinish({ remaining, madeUpToday, pace: 5, gender: 'man', today: day })
      .date;
  assert.equal(at(12020, 25, today), '2028-04-22'); // plan kept today
  assert.equal(at(12020, 0, '2026-12-28'), '2028-04-22'); // and the next day
  assert.equal(at(12045, 0, '2026-12-28'), '2028-04-23'); // a day skipped
  assert.equal(at(11995, 50, today), '2028-04-21'); // twice the share
});

test('the largest answers still give a date', () => {
  const remaining = estimateOwed({
    gender: 'man',
    age: 100,
    pubertyAge: 9,
    committedMonths: 0,
    prayersBefore: 0,
  });
  const finish = planFinish({
    remaining,
    madeUpToday: 0,
    pace: 1,
    gender: 'man',
    today,
  });
  assert.equal(finish.days, 91 * 365);
  assert.match(finish.date, /^\d{4}-\d{2}-\d{2}$/);
});

test('what is left never goes below zero', () => {
  const sum = { estimate: 100, adjustment: -10, missedSince: 2 };
  assert.equal(qadaRemaining({ ...sum, madeUpSince: 20 }), 72);
  assert.equal(qadaRemaining({ ...sum, madeUpSince: 500 }), 0);
});

test('lengths in years and months', () => {
  assert.deepEqual(planLength(2409), { years: 6, months: 7 });
  assert.deepEqual(planLength(803), { years: 2, months: 2 });
  assert.deepEqual(planLength(482), { years: 1, months: 4 });
  assert.deepEqual(planLength(241), { years: 0, months: 8 });
  assert.deepEqual(planLength(3), { years: 0, months: 1 });
});

test('puberty starts from 14 unless changed', () => {
  assert.equal(DEFAULT_PUBERTY_AGE, 14);
});
