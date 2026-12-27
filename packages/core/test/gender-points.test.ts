import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FARD_KEYS,
  QUEST_TEMPLATES,
  computeDayXp,
  fardScorePoints,
  isPerfect,
  maxDayItems,
  questTemplatesFor,
  type FardStatus,
  type ScoreCtx,
} from '../src/index.js';

const woman: ScoreCtx = { jamaahExpected: false, quranTierPages: 1 };
const man: ScoreCtx = { ...woman, jamaahExpected: true };

/** Prayer XP for one prayer with this status. */
const xp = (status: FardStatus, ctx: ScoreCtx) =>
  computeDayXp({ fard: { fajr: status } }, ctx, { date: '2026-12-27' })
    .entries.filter((e) => e.track === 'prayer')
    .reduce((sum, e) => sum + e.amount, 0);

test('a woman earns more at home than in the masjid', () => {
  assert.equal(fardScorePoints('alone', false), 30);
  assert.equal(fardScorePoints('jamaah', false), 20);
});

test("a man's points stay as they are", () => {
  assert.equal(fardScorePoints('jamaah', true), 30);
  assert.equal(fardScorePoints('alone', true), 20);
});

test('late and missed cost the same for both', () => {
  assert.equal(fardScorePoints('qada', false), -10);
  assert.equal(fardScorePoints('qada', true), -10);
  assert.equal(fardScorePoints('missed', false), -15);
  assert.equal(fardScorePoints('missed', true), -15);
});

test('XP mirrors the points', () => {
  assert.equal(xp('alone', woman), 10);
  assert.equal(xp('jamaah', woman), 8);
  assert.equal(xp('jamaah', man), 10);
  assert.equal(xp('alone', man), 8);
});

test("both places count for a woman's full day", () => {
  for (const status of ['alone', 'jamaah'] as const) {
    const items = {
      ...maxDayItems(),
      fard: Object.fromEntries(FARD_KEYS.map((k) => [k, status])),
    };
    assert.equal(isPerfect(items, woman), true, status);
  }
});

test('the Fajr in congregation quest is not offered to a woman', () => {
  const keys = (jamaahExpected: boolean) =>
    questTemplatesFor(jamaahExpected).map((t) => t.key);
  assert.equal(keys(false).includes('d.fajr_jamaah'), false);
  assert.equal(keys(false).length, QUEST_TEMPLATES.length - 1);
  assert.deepEqual(
    keys(true),
    QUEST_TEMPLATES.map((t) => t.key),
  );
});
