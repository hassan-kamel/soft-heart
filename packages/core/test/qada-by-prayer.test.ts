import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FARD_KEYS,
  correctionsFor,
  mostLeft,
  numbersByPrayer,
  perPrayer,
  splitEvenly,
  spreadTotal,
  standsOut,
  type PerPrayer,
  type QadaTally,
} from '../src/index.js';

/** Five numbers in the order of the day. */
const of = (...n: [number, number, number, number, number]): PerPrayer =>
  perPrayer((key) => n[FARD_KEYS.indexOf(key)]!);
const zero = of(0, 0, 0, 0, 0);
const tally = (p: Partial<QadaTally>): QadaTally => ({
  base: 0,
  corrections: zero,
  missed: zero,
  madeUp: zero,
  unassigned: 0,
  ...p,
});
const left = (t: QadaTally) => {
  const n = numbersByPrayer(t);
  return perPrayer((key) => n[key].left);
};
const sum = (p: PerPrayer) => FARD_KEYS.reduce((n, key) => n + p[key], 0);

test('an even split gives any remainder to the first prayers', () => {
  assert.deepEqual(splitEvenly(12_045), of(2409, 2409, 2409, 2409, 2409));
  assert.deepEqual(splitEvenly(12), of(3, 3, 2, 2, 2));
  assert.deepEqual(splitEvenly(-7), of(-1, -1, -1, -2, -2));
});

test('each prayer counts its own make-ups and misses', () => {
  const madeUp = of(60, 120, 120, 150, 150);
  assert.deepEqual(
    left(tally({ base: 12_045, madeUp })),
    of(2349, 2289, 2289, 2259, 2259),
  );
  assert.deepEqual(
    left(tally({ base: 10, missed: of(0, 0, 1, 0, 0) })),
    of(2, 2, 3, 2, 2),
  );
});

test('older make-ups without a prayer are shared evenly', () => {
  assert.deepEqual(left(tally({ base: 50, unassigned: 7 })), of(8, 8, 9, 9, 9));
});

test('a surplus comes off the prayers with the most left', () => {
  const n = numbersByPrayer(tally({ base: 10, madeUp: of(5, 0, 0, 0, 0) }));
  assert.deepEqual(n.fajr, { owed: 2, madeUp: 2, left: 0 });
  assert.deepEqual(n.dhuhr, { owed: 2, madeUp: 1, left: 1 });
  assert.deepEqual(n.isha, { owed: 2, madeUp: 0, left: 2 });
});

test('corrections land exactly on the numbers asked for', () => {
  const t = tally({ base: 10, madeUp: of(5, 0, 0, 0, 0), unassigned: 3 });
  const want = of(7, 0, 4, 1, 0);
  assert.deepEqual(left({ ...t, corrections: correctionsFor(t, want) }), want);
});

test('a new total is spread evenly and never below zero', () => {
  assert.deepEqual(
    spreadTotal(of(2349, 2289, 2289, 2259, 2259), 11_440),
    of(2348, 2288, 2288, 2258, 2258),
  );
  assert.deepEqual(spreadTotal(of(1, 0, 0, 0, 9), 5), of(0, 0, 0, 0, 5));
  assert.deepEqual(spreadTotal(of(3, 3, 3, 3, 3), 0), zero);
});

test("stands out only past a day's share", () => {
  assert.equal(standsOut(of(7, 7, 7, 7, 7), 3), null);
  // Four of today's prayers are logged; العشاء is only waiting its turn.
  assert.equal(standsOut(of(7, 7, 7, 7, 10), 3), null);
  assert.equal(standsOut(of(7, 7, 7, 7, 11), 3), 'isha');
  assert.equal(mostLeft(of(1, 4, 4, 0, 0)), 'dhuhr');
  assert.equal(mostLeft(zero), null);
});

test('the five always add up to the total', () => {
  // The same cases on every run.
  let seed = 7;
  const upTo = (n: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % n;
  };
  for (let i = 0; i < 5_000; i++) {
    const t: QadaTally = {
      base: upTo(60) - 5,
      corrections: perPrayer(() => upTo(12) - 5),
      missed: perPrayer(() => upTo(12)),
      madeUp: perPrayer(() => upTo(12)),
      unassigned: upTo(12),
    };
    const got = left(t);
    const total =
      t.base +
      sum(t.corrections) +
      sum(t.missed) -
      sum(t.madeUp) -
      t.unassigned;
    assert.equal(sum(got), Math.max(0, total), JSON.stringify(t));
    assert.ok(Object.values(got).every((n) => n >= 0));
  }
});
