import { estimateOwed, planFinish, type QadaAnswers } from '@good-heart/core';
import type { QadaPlan } from '../types';
import { LocalError, type LocalContext } from './context';
import { rescoreToday, todayKey } from './days';
import type { SqlDb } from './db/types';
import { defaultDayWriteHooks } from './hooks';
import { readProfile } from './profile';
import { readPlanRow, readProgress, settleQadaPlan } from './qada-progress';

/** The make-up plan, or null when the questions were never answered. */
export async function getQadaPlan(ctx: LocalContext): Promise<QadaPlan | null> {
  const row = await readPlanRow(ctx.db);
  if (!row) return null;
  const today = todayKey(ctx, await readProfile(ctx));
  const { madeUp, madeUpToday, missed, remaining } = await readProgress(
    ctx.db,
    row,
    today,
  );
  const { gender, pace } = row;
  return {
    gender,
    age: row.age,
    pubertyAge: row.puberty_age,
    committedMonths: row.committed_months,
    prayersBefore: row.prayers_before,
    estimate: row.estimate,
    pace,
    startDate: row.start_date,
    finishedDate: row.finished_date,
    today,
    madeUp,
    madeUpToday,
    missed,
    remaining,
    finish:
      pace === null || remaining === 0
        ? null
        : planFinish({ remaining, madeUpToday, pace, gender, today }),
  };
}

async function requirePlan(ctx: LocalContext): Promise<QadaPlan> {
  const plan = await getQadaPlan(ctx);
  if (!plan) throw new LocalError(404, 'qada_plan_missing');
  return plan;
}

/**
 * Stores the answers and the chosen pace (null when nothing is owed).
 * Answering again replaces the estimate and clears any correction, but keeps
 * the start date, so everything made up since then still counts.
 */
export async function saveQadaAnswers(
  ctx: LocalContext,
  answers: QadaAnswers,
  pace: number | null,
): Promise<QadaPlan> {
  const profile = await readProfile(ctx);
  const today = todayKey(ctx, profile);
  const ruleChanged = await ctx.db.transaction(async (tx) => {
    const previous = await readPlanRow(tx);
    const now = ctx.now().toISOString();
    await tx.run(
      `INSERT INTO qada_plan (id, gender, age, puberty_age, committed_months,
         prayers_before, estimate, adjustment, pace, start_date, created_at, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET gender = excluded.gender,
         age = excluded.age, puberty_age = excluded.puberty_age,
         committed_months = excluded.committed_months,
         prayers_before = excluded.prayers_before,
         estimate = excluded.estimate, adjustment = 0, pace = excluded.pace,
         finished_date = NULL, updated_at = excluded.updated_at`,
      [
        answers.gender,
        answers.age,
        answers.pubertyAge,
        answers.committedMonths,
        answers.prayersBefore,
        estimateOwed(answers),
        pace,
        today,
        now,
        now,
      ],
    );
    await settleQadaPlan(tx, today);
    const jamaahExpected = expectsJamaah(
      answers,
      previous?.gender === 'woman',
      profile.jamaahExpected,
    );
    if (jamaahExpected === profile.jamaahExpected) return false;
    await tx.run('UPDATE profile SET jamaah_expected = ? WHERE id = 1', [
      jamaahExpected ? 1 : 0,
    ]);
    return true;
  });
  // Closed days keep their points; today is still open, so it follows the rule.
  if (ruleChanged) await rescoreToday(ctx, defaultDayWriteHooks);
  return requirePlan(ctx);
}

/** A man's setting is left alone, unless he is changing an answer of woman. */
function expectsJamaah(
  answers: QadaAnswers,
  wasWoman: boolean,
  current: boolean,
): boolean {
  if (answers.gender === 'woman') return false;
  return wasWoman ? true : current;
}

async function updatePlan(
  ctx: LocalContext,
  db: SqlDb,
  column: 'pace' | 'adjustment',
  value: number,
): Promise<void> {
  await db.run(
    `UPDATE qada_plan SET ${column} = ?, updated_at = ? WHERE id = 1`,
    [value, ctx.now().toISOString()],
  );
}

export async function setQadaPace(
  ctx: LocalContext,
  pace: number,
): Promise<QadaPlan> {
  await requirePlan(ctx);
  await updatePlan(ctx, ctx.db, 'pace', pace);
  return requirePlan(ctx);
}

/** Sets what is left to the person's own number; later days move it as usual. */
export async function correctQadaRemaining(
  ctx: LocalContext,
  remaining: number,
): Promise<QadaPlan> {
  const today = todayKey(ctx, await readProfile(ctx));
  await ctx.db.transaction(async (tx) => {
    const row = await readPlanRow(tx);
    if (!row) throw new LocalError(404, 'qada_plan_missing');
    const { madeUp, missed } = await readProgress(tx, row, today);
    await updatePlan(
      ctx,
      tx,
      'adjustment',
      remaining - (row.estimate + missed - madeUp),
    );
    await settleQadaPlan(tx, today);
  });
  return requirePlan(ctx);
}
