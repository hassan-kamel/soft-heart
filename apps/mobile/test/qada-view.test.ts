import type { DayItems } from '@good-heart/core';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FARD_KEYS,
  mergeDayItems,
  perPrayer,
  qadaTotal,
  type DayItems,
  type FardKey,
  type FardStatus,
  type PerPrayer,
} from '@good-heart/core';
import { catalogAr } from '../lib/i18n/catalog-ar';
import { setLocale } from '../lib/i18n/locale-store';
import { createLatestSave } from '../lib/latest-save';
import {
  cardPatch,
  extraRows,
  extrasTotal,
  latinDigits,
  leftText,
  lengthText,
  madeUpWith,
  openCorrection,
  readCorrection,
  typePrayer,
  typeTotal,
  profileQadaEntry,
  qadaButton,
  qadaCardKind,
  qadaToday,
  readCount,
  shouldCelebrateQada,
  manualPatch,
} from '../lib/qada-view';
import type { QadaPlan } from '../lib/types';

/** Five numbers in the order of the day. */
const of = (...n: [number, number, number, number, number]): PerPrayer =>
  perPrayer((key) => n[FARD_KEYS.indexOf(key)]!);

const allLeft = (left: PerPrayer): QadaPlan['byPrayer'] => {
  const numbers = (key: FardKey) => ({
    owed: left[key],
    madeUp: 0,
    left: left[key],
  });
  return {
    fajr: numbers('fajr'),
    dhuhr: numbers('dhuhr'),
    asr: numbers('asr'),
    maghrib: numbers('maghrib'),
    isha: numbers('isha'),
  };
};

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
  byPrayer: allLeft(of(2409, 2409, 2409, 2409, 2409)),
  finish: { days: 482, date: '2028-04-22' },
};

/** The plan with these numbers left. */
const planLeft = (left: PerPrayer): QadaPlan => ({
  ...plan,
  remaining: Object.values(left).reduce((sum, n) => sum + n, 0),
  byPrayer: allLeft(left),
});

function button(p: {
  slot?: FardKey;
  status?: FardStatus | null;
  count?: number;
  left?: PerPrayer;
  locked?: boolean;
  plan?: QadaPlan | null;
}) {
  const { slot = 'fajr', status = 'jamaah', count = 0, locked = false } = p;
  return qadaButton({
    plan:
      p.plan === undefined
        ? planLeft(p.left ?? of(20, 20, 20, 20, 20))
        : p.plan,
    slot,
    status,
    made: { prayer: slot, count },
    locked,
  });
}

test('offered only on a prayed prayer', () => {
  for (const status of ['jamaah', 'alone', 'qada'] as const)
    assert.deepEqual(button({ status }), {
      kind: 'offer',
      prayer: 'fajr',
      count: 5,
    });
  for (const status of [null, 'missed'] as const)
    assert.deepEqual(button({ status }), { kind: 'hidden' });
});

test('hidden without a plan, on a closed day, and when nothing is left', () => {
  const hidden = { kind: 'hidden' };
  assert.deepEqual(button({ plan: null }), hidden);
  assert.deepEqual(button({ plan: { ...plan, pace: null } }), hidden);
  assert.deepEqual(button({ locked: true }), hidden);
  assert.deepEqual(button({ left: of(0, 0, 0, 0, 0) }), hidden);
});

test('what was logged stays visible and editable after the last one', () => {
  assert.deepEqual(button({ left: of(0, 0, 0, 0, 0), count: 5 }), {
    kind: 'logged',
    prayer: 'fajr',
    count: 5,
  });
});

test('make-ups stay editable when the prayer is changed to missed', () => {
  assert.deepEqual(button({ status: 'missed', count: 5 }), {
    kind: 'logged',
    prayer: 'fajr',
    count: 5,
  });
});

test('a finished prayer offers the one with the most left', () => {
  const left = of(0, 0, 40, 60, 60);
  assert.deepEqual(button({ slot: 'asr', left }), {
    kind: 'offer',
    prayer: 'asr',
    count: 5,
  });
  assert.deepEqual(button({ slot: 'fajr', left }), {
    kind: 'offer',
    prayer: 'maghrib',
    count: 5,
  });
});

test('never offers more than that prayer has left', () => {
  const left = of(0, 2, 0, 0, 0);
  for (const slot of ['dhuhr', 'isha'] as const)
    assert.deepEqual(button({ slot, left }), {
      kind: 'offer',
      prayer: 'dhuhr',
      count: 2,
    });
});

test('a card holds one prayer', () => {
  const patch = cardPatch('dhuhr', { prayer: 'asr', count: 3 });
  const merged = mergeDayItems(
    { qada: { 'dhuhr.fajr': 5, fajr: 2, 'extra.isha': 1 } },
    { qada: patch },
  );
  assert.deepEqual(madeUpWith(merged.qada, 'dhuhr'), {
    prayer: 'asr',
    count: 3,
  });
  assert.equal(qadaTotal(merged), 6);
});

test('a card with no make-ups holds none, for its own prayer', () => {
  assert.deepEqual(madeUpWith({ fajr: 2, 'dhuhr.asr': 0 }, 'dhuhr'), {
    prayer: 'dhuhr',
    count: 0,
  });
});

test('the words name another prayer only when it is another', () => {
  const { qada } = catalogAr;
  assert.equal(qada.addOther(3, 'الفجر'), '+3 الفجر');
  assert.equal(
    qada.logOtherWith(3, 'الفجر', 'الظهر'),
    'قضيت 3 فوائت من الفجر مع الظهر',
  );
  assert.equal(qada.logWith(2, 'الظهر'), 'قضيت فائتتين مع الظهر');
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

test('extras are one row for each prayer', () => {
  const rows = extraRows({ fajr: 5, 'extra.isha': 2 }, undefined);
  assert.deepEqual(
    rows.map((r) => r.key),
    ['extra.fajr', 'extra.dhuhr', 'extra.asr', 'extra.maghrib', 'extra.isha'],
  );
  assert.equal(rows[4]?.count, 2);
});

test('an extra without a prayer keeps its row', () => {
  // Still there at 0, so the row does not vanish under the finger.
  const rows = extraRows({ extra: 0 }, { extra: 4 });
  assert.deepEqual(rows[0], { key: 'extra', prayer: null, count: 0 });
  assert.equal(rows.length, 6);
  assert.equal(extrasTotal({ fajr: 5, extra: 4, 'extra.asr': 1 }), 5);
});

test('manual entry sends only the extras changed there', () => {
  const from: DayItems = { qada: { fajr: 5, 'extra.asr': 1 } };
  const draft: DayItems = { qada: { ...from.qada, 'extra.isha': 2 } };
  assert.deepEqual(manualPatch(draft, from), { qada: { 'extra.isha': 2 } });
  const undone: DayItems = { qada: { ...from.qada, 'extra.asr': 0 } };
  assert.deepEqual(manualPatch(undone, from), { qada: { 'extra.asr': 0 } });
});

const opened = openCorrection(of(100, 100, 100, 100, 100));

test('typing a total digit by digit', () => {
  const c = ['5', '50', '505'].reduce(typeTotal, opened);
  assert.deepEqual(readCorrection(c), of(101, 101, 101, 101, 101));
});

test('typing one prayer moves the total', () => {
  const c = typePrayer(opened, 'fajr', '250');
  assert.equal(c.total, '650');
  // A new total now starts from the number just typed.
  assert.equal(readCorrection(typeTotal(c, '645'))?.fajr, 249);
});

test('a correction that cannot be read is not saved', () => {
  const cleared = typePrayer(opened, 'asr', '');
  assert.equal(cleared.total, '');
  assert.equal(readCorrection(cleared), null);
  assert.equal(readCorrection(typeTotal(opened, '200001')), null);
  assert.equal(readCorrection(typePrayer(opened, 'asr', '200000')), null);
  assert.equal(readCorrection(typeTotal(opened, '\u0660'))?.isha, 0);
});

test('a prayer says what is left, or that it is all made up', () => {
  assert.equal(leftText(2349), 'الباقي 2,349');
  assert.equal(leftText(0), 'أتممتها');
});
