import type { DayItems } from '@good-heart/core';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DayItems, FardStatus } from '@good-heart/core';
import { setLocale } from '../lib/i18n/locale-store';
import { createLatestSave } from '../lib/latest-save';
import {
  latinDigits,
  lengthText,
  profileQadaEntry,
  qadaButton,
  qadaCardKind,
  qadaToday,
  readCount,
  shouldCelebrateQada,
  manualPatch,
} from '../lib/qada-view';
import type { QadaPlan } from '../lib/types';

const plan: QadaPlan = {
  gender: 'man',
  age: 28,
  pubertyAge: 14,
  committedMonths: 36,
  prayersBefore: 2,
  estimate: 12_045,
  pace: 5,
  startDate: '2026-12-01',
  finishedDate: null,
  today: '2026-12-27',
  madeUp: 0,
  madeUpToday: 0,
  missed: 0,
  remaining: 12_045,
  finish: { days: 482, date: '2028-04-22' },
};

function button(p: {
  status?: FardStatus | null;
  count?: number;
  remaining?: number;
  locked?: boolean;
  plan?: QadaPlan | null;
}) {
  const { status = 'jamaah', count = 0, remaining = 100, locked = false } = p;
  return qadaButton({
    plan: p.plan === undefined ? { ...plan, remaining } : p.plan,
    status,
    count,
    locked,
  });
}

test('offered only on a prayed prayer', () => {
  for (const status of ['jamaah', 'alone', 'qada'] as const)
    assert.deepEqual(button({ status }), { kind: 'offer', add: 5 });
  for (const status of [null, 'missed'] as const)
    assert.deepEqual(button({ status }), { kind: 'hidden' });
});

test('hidden without a plan, on a closed day, and when nothing is left', () => {
  const hidden = { kind: 'hidden' };
  assert.deepEqual(button({ plan: null }), hidden);
  assert.deepEqual(button({ plan: { ...plan, pace: null } }), hidden);
  assert.deepEqual(button({ locked: true }), hidden);
  assert.deepEqual(button({ remaining: 0 }), hidden);
});

test('what was logged stays visible and editable after the last one', () => {
  assert.deepEqual(button({ remaining: 0, count: 5 }), {
    kind: 'logged',
    count: 5,
  });
});

test('make-ups stay editable when the prayer is changed to missed', () => {
  assert.deepEqual(button({ status: 'missed', count: 5 }), {
    kind: 'logged',
    count: 5,
  });
});

test('the last tap never offers more than is left', () => {
  assert.deepEqual(button({ remaining: 3 }), { kind: 'offer', add: 3 });
});

test('the card shows the finish on its day, then goes away', () => {
  assert.equal(qadaCardKind(plan), 'active');
  assert.equal(qadaCardKind(undefined), 'hidden');
  assert.equal(qadaCardKind(null), 'hidden');
  assert.equal(qadaCardKind({ ...plan, pace: null }), 'hidden');
  const done = { ...plan, remaining: 0, finish: null };
  const on = (finishedDate: string) => qadaCardKind({ ...done, finishedDate });
  assert.equal(on('2026-12-27'), 'finished');
  assert.equal(on('2026-12-26'), 'hidden');
});

test('today counts toward the plan, and more brings the date closer', () => {
  const at = (madeUpToday: number, remaining = 12_045) =>
    qadaToday({ ...plan, madeUpToday, remaining });
  assert.deepEqual(at(10), {
    done: 10,
    target: 25,
    left: 15,
    beyond: 0,
    percent: 40,
  });
  assert.equal(at(25).left, 0);
  assert.equal(at(30).beyond, 5);
  assert.equal(at(30).percent, 100);
  // The last day asks only for what is left.
  assert.equal(at(5, 3).target, 8);
  assert.equal(at(5, 3).left, 3);
});

test('celebrates once per day', () => {
  const at = (celebratedOn: string | null, finished = true) =>
    shouldCelebrateQada({ finished, date: '2026-12-27', celebratedOn });
  assert.equal(at(null), true);
  assert.equal(at('2026-12-27'), false);
  assert.equal(at('2026-12-20'), true);
  assert.equal(at(null, false), false);
});

test('quick taps save the last number, one save at a time', async () => {
  const saved: number[] = [];
  let release: () => void = () => {};
  const request = createLatestSave(async (n) => {
    saved.push(n);
    await new Promise<void>((resolve) => (release = resolve));
  });
  const first = request(1);
  void request(2);
  void request(3);
  release();
  await new Promise((resolve) => setImmediate(resolve));
  release();
  assert.equal(await first, true);
  assert.deepEqual(saved, [1, 3]);
});

test('a failed save reports it and the next one still runs', async () => {
  let fail = true;
  const request = createLatestSave(async () => {
    if (fail) throw new Error('no');
  });
  assert.equal(await request(1), false);
  fail = false;
  assert.equal(await request(2), true);
});

test('Profile opens the plan, or starts one', () => {
  assert.equal(profileQadaEntry(plan), 'plan');
  assert.equal(profileQadaEntry({ ...plan, pace: null }), 'start');
  assert.equal(profileQadaEntry(null), 'hidden');
  assert.equal(profileQadaEntry(undefined), 'hidden');
});

test('a corrected total is read in either set of digits', () => {
  assert.equal(readCount('12045'), 12_045);
  assert.equal(readCount(' 12,045 '), 12_045);
  assert.equal(readCount('\u0661\u0662\u0660'), 120);
  assert.equal(readCount('\u06f1\u06f2'), 12);
  assert.equal(readCount('0'), 0);
  for (const bad of ['', '-5', '1.5', 'abc', '200001'])
    assert.equal(readCount(bad), null, bad);
});

test('a plan that ends within a month counts its days', () => {
  assert.deepEqual([1, 2, 3, 10, 11, 29].map(lengthText), [
    'يوم واحد',
    'يومان',
    '3 أيام',
    '10 أيام',
    '11 يومًا',
    '29 يومًا',
  ]);
  assert.equal(lengthText(30), 'شهر');
  assert.equal(lengthText(803), 'سنتان وشهران');
  setLocale('en');
  assert.equal(lengthText(1), '1 day');
  assert.equal(lengthText(5), '5 days');
  assert.equal(lengthText(241), '8 months');
  setLocale('ar');
});

test('typed digits show as 0 to 9', () => {
  assert.equal(latinDigits('\u0661\u06f2 3'), '12 3');
});

test('a manual entry left open does not bring old make-ups back', () => {
  const from: DayItems = { qada: { fajr: 5, extra: 1 } };
  const pages: DayItems = { ...from, quran: { pages: 3 } };
  assert.deepEqual(manualPatch(pages, from), { quran: { pages: 3 } });
  const extra: DayItems = { ...from, qada: { fajr: 5, extra: 4 } };
  assert.deepEqual(manualPatch(extra, from), { qada: { extra: 4 } });
});
