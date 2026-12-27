import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FARD_KEYS,
  QADA_KEYS,
  perPrayer,
  spreadTotal,
  type DayItems,
  type QadaAnswers,
} from '@good-heart/core';
import { getDay, patchDayItems } from '../../lib/local/days';
import { defaultDayWriteHooks } from '../../lib/local/hooks';
import { readProfile, updateProfile } from '../../lib/local/profile';
import {
  correctQada,
  getQadaPlan,
  saveQadaAnswers,
  setQadaPace,
} from '../../lib/local/qada-plan';
import type { QadaPlan } from '../../lib/types';
import { makeCtx, type TestCtx } from '../helpers/ctx';

const man: QadaAnswers = {
  gender: 'man',
  age: 28,
  pubertyAge: 14,
  committedMonths: 36,
  prayersBefore: 2,
};
const woman: QadaAnswers = { ...man, gender: 'woman' };

const start = () => makeCtx('2026-12-27T10:00:00Z');

/** Saves acts on the context's current day, as the app does. */
const log = (ctx: TestCtx, items: DayItems) =>
  patchDayItems(
    ctx,
    ctx.now().toISOString().slice(0, 10),
    items,
    defaultDayWriteHooks,
  );

const leftOf = (p: QadaPlan | null) =>
  FARD_KEYS.map((key) => p?.byPrayer[key].left);

/** Corrects the total only, as typing a new one in the sheet does. */
async function correctTotal(ctx: TestCtx, total: number): Promise<QadaPlan> {
  const plan = await getQadaPlan(ctx);
  assert.ok(plan);
  const left = perPrayer((key) => plan.byPrayer[key].left);
  return correctQada(ctx, spreadTotal(left, total));
}

test('no answers yet', async () => {
  assert.equal(await getQadaPlan(await start()), null);
});

test('a plan starts today', async () => {
  const p = await saveQadaAnswers(await start(), man, 5);
  assert.equal(p.estimate, 12045);
  assert.equal(p.remaining, 12045);
  assert.equal(p.startDate, '2026-12-27');
  assert.equal(p.today, '2026-12-27');
  assert.deepEqual(p.finish, { days: 482, date: '2028-04-22' });
});

test('make-ups count down and a missed prayer counts up', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await log(ctx, { qada: { fajr: 5, extra: 5 }, fard: { asr: 'missed' } });
  const p = await getQadaPlan(ctx);
  assert.equal(p?.madeUp, 10);
  assert.equal(p?.madeUpToday, 10);
  assert.equal(p?.remaining, 12036);
});

test('make-ups an older version stored count too', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await log(ctx, { qada: { extra: 4 } });
  await ctx.db.run(
    "UPDATE day_items SET act_key = 'qada.backlog' WHERE act_key = 'qada.extra'",
  );
  assert.equal((await getQadaPlan(ctx))?.madeUp, 4);
});

test('a late prayer and an unlogged one are not owed', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await log(ctx, { fard: { fajr: 'qada' } });
  assert.equal((await getQadaPlan(ctx))?.remaining, 12045);
});

test('a missed prayer on an excused day is not owed', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await ctx.db.run(
    `INSERT INTO prayer_exemptions (id, kind, start_date, end_date, created_at)
     VALUES ('ex1', 'haid', '2026-12-26', '2026-12-28', 'now')`,
  );
  await log(ctx, { fard: { fajr: 'missed' } });
  assert.equal((await getQadaPlan(ctx))?.remaining, 12045);
});

test('days before the plan do not count', async () => {
  const ctx = await makeCtx('2026-12-26T10:00:00Z');
  await log(ctx, { qada: { extra: 5 }, fard: { asr: 'missed' } });
  ctx.setNow('2026-12-27T10:00:00Z');
  const p = await saveQadaAnswers(ctx, man, 5);
  assert.equal(p.madeUp, 0);
  assert.equal(p.remaining, 12045);
});

test('a skipped day moves the date by one', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  ctx.setNow('2026-12-28T10:00:00Z');
  assert.equal((await getQadaPlan(ctx))?.finish?.date, '2028-04-23');
});

test('changing the pace keeps what was made up', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await log(ctx, { qada: { extra: 10 } });
  const p = await setQadaPace(ctx, 3);
  assert.equal(p.pace, 3);
  assert.equal(p.remaining, 12035);
  await assert.rejects(setQadaPace(ctx, 21));
});

test('correcting the total holds after more make-ups', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await log(ctx, { qada: { extra: 10 } });
  assert.equal((await correctTotal(ctx, 500)).remaining, 500);
  await log(ctx, { qada: { extra: 15 } });
  assert.equal((await getQadaPlan(ctx))?.remaining, 495);
});

test('correcting to zero finishes the plan', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  const p = await correctTotal(ctx, 0);
  assert.equal(p.finishedDate, '2026-12-27');
  assert.equal(p.finish, null);
  const back = await correctTotal(ctx, 40);
  assert.equal(back.finishedDate, null);
  assert.equal(back.remaining, 40);
});

test('answering again keeps the start date and what was made up', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await log(ctx, { qada: { extra: 10 } });
  await correctTotal(ctx, 500);
  ctx.setNow('2027-01-10T10:00:00Z');
  const p = await saveQadaAnswers(ctx, man, 3);
  assert.equal(p.startDate, '2026-12-27');
  assert.equal(p.remaining, 12035);
  assert.equal(p.pace, 3);
});

test('finishing, then a missed prayer brings the plan back', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await correctTotal(ctx, 5);
  assert.equal((await log(ctx, { qada: { fajr: 4 } })).qadaFinished, undefined);
  assert.equal((await log(ctx, { qada: { fajr: 5 } })).qadaFinished, true);
  assert.equal((await getQadaPlan(ctx))?.finishedDate, '2026-12-27');
  // Already finished: the next save does not finish it again.
  const next = await log(ctx, { quran: { pages: 1 } });
  assert.equal(next.qadaFinished, undefined);
  await log(ctx, { fard: { isha: 'missed' } });
  const p = await getQadaPlan(ctx);
  assert.equal(p?.finishedDate, null);
  assert.equal(p?.remaining, 1);
});

test('nothing owed: saved without a pace', async () => {
  const ctx = await start();
  const p = await saveQadaAnswers(ctx, { ...man, prayersBefore: 5 }, null);
  assert.equal(p.pace, null);
  assert.equal(p.finish, null);
  assert.equal(p.finishedDate, null);
  const saved = await log(ctx, { fard: { fajr: 'jamaah' } });
  assert.equal(saved.qadaFinished, undefined);
});

test('gender sets the prayer rule, and changing it back restores it', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, woman, 5);
  assert.equal((await readProfile(ctx)).jamaahExpected, false);
  await saveQadaAnswers(ctx, man, 5);
  assert.equal((await readProfile(ctx)).jamaahExpected, true);
});

test('a man keeps the prayer rule he already had', async () => {
  const ctx = await start();
  await updateProfile(ctx, { jamaahExpected: false });
  await saveQadaAnswers(ctx, man, 5);
  assert.equal((await readProfile(ctx)).jamaahExpected, false);
});

async function twoDaysInCongregation(): Promise<TestCtx> {
  const ctx = await makeCtx('2026-12-26T10:00:00Z');
  await log(ctx, { fard: { fajr: 'jamaah' } });
  ctx.setNow('2026-12-27T10:00:00Z');
  await log(ctx, { fard: { fajr: 'jamaah' } });
  return ctx;
}

test('answering rescores today only', async () => {
  const ctx = await twoDaysInCongregation();
  await saveQadaAnswers(ctx, woman, 5);
  assert.equal((await getDay(ctx, '2026-12-27')).total, 20);
  assert.equal((await getDay(ctx, '2026-12-26')).total, 30);
});

test('rescoring today keeps the XP of a quest it completed', async () => {
  const ctx = await twoDaysInCongregation();
  await ctx.db.run(
    `INSERT INTO user_quests (id, template_key, period_start, status, created_at, updated_at)
     VALUES ('q1', 'd.one_on_time', '2026-12-27', 'active', 'now', 'now')`,
  );
  await ctx.db.run(
    `UPDATE user_quests SET status = 'completed', xp_awarded = 10,
       award_date = '2026-12-27' WHERE id = 'q1'`,
  );
  await saveQadaAnswers(ctx, woman, 5);
  const row = await ctx.db.get<{ xp: number }>(
    "SELECT SUM(amount) AS xp FROM xp_ledger WHERE date = '2026-12-27' AND track = 'quest'",
  );
  assert.equal(row?.xp, 10);
});

test("a closed day's breakdown adds up to its stored total", async () => {
  const ctx = await twoDaysInCongregation();
  await saveQadaAnswers(ctx, woman, 5);
  const day = await getDay(ctx, '2026-12-26');
  assert.ok(day.breakdown);
  const { fardPenalty, ...parts } = day.breakdown;
  assert.equal(fardPenalty, 0);
  assert.equal(
    Object.values(parts).reduce((sum, n) => sum + n, 0),
    30,
  );
});

test('make-ups beyond what was left do not cancel a later missed prayer', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await correctTotal(ctx, 3);
  await log(ctx, { qada: { extra: 20 } });
  // The same day the count can still be put right.
  await log(ctx, { qada: { extra: 2 } });
  assert.equal((await getQadaPlan(ctx))?.remaining, 1);
  await log(ctx, { qada: { extra: 20 } });
  ctx.setNow('2026-12-29T10:00:00Z');
  await log(ctx, { fard: { fajr: 'missed', asr: 'missed' } });
  const p = await getQadaPlan(ctx);
  assert.equal(p?.remaining, 2);
  assert.equal(p?.finishedDate, null);
  await log(ctx, { qada: { fajr: 1 } });
  assert.equal((await getQadaPlan(ctx))?.remaining, 1);
});

test('correcting a mistaken "missed" is not finishing the plan again', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 5);
  await correctTotal(ctx, 5);
  assert.equal((await log(ctx, { qada: { fajr: 5 } })).qadaFinished, true);
  ctx.setNow('2027-01-10T10:00:00Z');
  await log(ctx, { fard: { isha: 'missed' } });
  const fixed = await log(ctx, { fard: { isha: 'alone' } });
  assert.equal(fixed.qadaFinished, undefined);
  assert.equal((await getQadaPlan(ctx))?.remaining, 0);
});

test('each make-up counts for its prayer', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 3);
  await log(ctx, {
    qada: { fajr: 3, 'dhuhr.fajr': 3, 'extra.isha': 2 },
    fard: { asr: 'missed' },
  });
  const p = await getQadaPlan(ctx);
  assert.deepEqual(leftOf(p), [2403, 2409, 2410, 2409, 2407]);
  assert.equal(p?.remaining, 12_038);
  assert.deepEqual(p?.byPrayer.fajr, { owed: 2409, madeUp: 6, left: 2403 });
});

test('correcting by prayer holds after more make-ups', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 3);
  await log(ctx, { qada: { extra: 7 } });
  const want = { fajr: 900, dhuhr: 0, asr: 40, maghrib: 0, isha: 60 };
  const p = await correctQada(ctx, want);
  assert.deepEqual(leftOf(p), [900, 0, 40, 0, 60]);
  assert.equal(p.remaining, 1000);
  await log(ctx, { qada: { fajr: 3 } });
  assert.deepEqual(leftOf(await getQadaPlan(ctx)), [897, 0, 40, 0, 60]);
});

test('a miss after a surplus lands on its prayer', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 3);
  await correctQada(ctx, { fajr: 1, dhuhr: 4, asr: 0, maghrib: 4, isha: 4 });
  await log(ctx, { qada: { fajr: 4 } });
  assert.deepEqual(leftOf(await getQadaPlan(ctx)), [0, 3, 0, 3, 3]);
  // Until the day closes an undo still works.
  await log(ctx, { qada: { fajr: 1 } });
  assert.deepEqual(leftOf(await getQadaPlan(ctx)), [0, 4, 0, 4, 4]);
  await log(ctx, { qada: { fajr: 4 } });
  ctx.setNow('2026-12-28T10:00:00Z');
  await log(ctx, { fard: { asr: 'missed' } });
  assert.deepEqual(leftOf(await getQadaPlan(ctx)), [0, 3, 1, 3, 3]);
});

test('answering again splits evenly and keeps what was made up', async () => {
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 3);
  await log(ctx, { qada: { fajr: 3 } });
  await correctQada(ctx, { fajr: 5, dhuhr: 5, asr: 5, maghrib: 5, isha: 5 });
  const p = await saveQadaAnswers(ctx, man, 3);
  assert.deepEqual(leftOf(p), [2406, 2409, 2409, 2409, 2409]);
});

test('the five always add up to what is left', async () => {
  // The same days on every run.
  let seed = 11;
  const upTo = (n: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % n;
  };
  const ctx = await start();
  await saveQadaAnswers(ctx, man, 3);
  await correctTotal(ctx, 60);
  for (let day = 0; day < 60; day++) {
    ctx.setNow(new Date(Date.UTC(2026, 11, 27 + day, 10)).toISOString());
    for (let tap = 0; tap < 3; tap++) {
      const key = QADA_KEYS[upTo(QADA_KEYS.length)]!;
      const prayer = FARD_KEYS[upTo(5)]!;
      // A smaller count than before is an undo.
      await log(ctx, {
        qada: { [key]: upTo(5) },
        fard: { [prayer]: upTo(2) ? 'missed' : 'alone' },
      });
      if (upTo(20) === 0)
        await correctQada(
          ctx,
          perPrayer(() => upTo(12)),
        );
      const p = await getQadaPlan(ctx);
      const left = leftOf(p).map((n) => n ?? NaN);
      assert.equal(
        left.reduce((sum, n) => sum + n, 0),
        p?.remaining,
      );
      assert.ok(left.every((n) => n >= 0));
    }
  }
});
