import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeScore,
  dayItemsSchema,
  evaluate,
  flattenDayItems,
  isPresent,
  mergeDayItems,
  qadaTotal,
  unflattenDayItems,
  type DayItems,
  type ScoreCtx,
} from '../src/index.js';

const man: ScoreCtx = { jamaahExpected: true, quranTierPages: 1 };

test('counts survive storage, one row each', () => {
  const items: DayItems = { qada: { fajr: 5, isha: 3, extra: 2 } };
  const rows = flattenDayItems(items);
  assert.deepEqual(rows.map((r) => r.actKey).sort(), [
    'qada.extra',
    'qada.fajr',
    'qada.isha',
  ]);
  assert.deepEqual(unflattenDayItems(rows).qada, items.qada);
});

test('an old backlog row reads as extra', () => {
  const row = (actKey: string, count: number) => ({
    actKey,
    outcome: { count },
    points: 0,
  });
  assert.deepEqual(unflattenDayItems([row('qada.backlog', 4)]).qada, {
    extra: 4,
  });
  assert.deepEqual(
    unflattenDayItems([row('qada.backlog', 4), row('qada.extra', 2)]).qada,
    { extra: 6 },
  );
  assert.equal(unflattenDayItems([row('qada.backlog', 0)]).qada, undefined);
});

test("saving one prayer's count keeps the others", () => {
  const merged = mergeDayItems(
    { qada: { fajr: 5, extra: 2 } },
    { qada: { dhuhr: 3 } },
  );
  assert.deepEqual(merged.qada, { fajr: 5, extra: 2, dhuhr: 3 });
});

test('a count set to 0 leaves no row', () => {
  assert.deepEqual(flattenDayItems({ qada: { fajr: 0 } }), []);
});

test('the total covers every prayer and the extras', () => {
  assert.equal(qadaTotal({}), 0);
  assert.equal(qadaTotal({ qada: { fajr: 5, isha: 3, extra: 2 } }), 10);
});

test('25 make-ups earn what 5 earn', () => {
  const total = (n: number) =>
    computeScore({ qada: { fajr: n, dhuhr: n } }, man).total;
  assert.equal(total(2), 12);
  assert.equal(total(3), 15);
  assert.equal(total(25), 15);
});

test('make-ups alone make the day present, and zero does not', () => {
  assert.equal(isPresent({ qada: { asr: 1 } }, man), true);
  assert.equal(isPresent({ qada: { asr: 0 } }, man), false);
});

test("the weekly quest reads the day's total", () => {
  const criteria = { type: 'qada_backlog', min: 5 } as const;
  assert.equal(evaluate(criteria, { qada: { fajr: 3, extra: 2 } }), true);
  assert.equal(evaluate(criteria, { qada: { fajr: 3, extra: 1 } }), false);
});

test('counts above 99 are refused', () => {
  const ok = (n: number) =>
    dayItemsSchema.safeParse({ qada: { fajr: n } }).success;
  assert.equal(ok(99), true);
  assert.equal(ok(100), false);
  assert.equal(ok(-1), false);
  assert.equal(ok(1.5), false);
});
