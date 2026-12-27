import { qadaRemaining, type Gender } from '@good-heart/core';
import type { SqlDb } from './db/types';

/** The stored plan and what the logged days add up to since it started. */

export type QadaPlanRow = {
  gender: Gender;
  age: number;
  puberty_age: number;
  committed_months: number;
  prayers_before: number;
  estimate: number;
  adjustment: number;
  pace: number | null;
  start_date: string;
  finished_date: string | null;
};

export type QadaProgress = {
  madeUp: number;
  madeUpToday: number;
  missed: number;
  remaining: number;
};

export async function readPlanRow(db: SqlDb): Promise<QadaPlanRow | null> {
  return db.get<QadaPlanRow>('SELECT * FROM qada_plan WHERE id = 1');
}

const LAST_DATE = '9999-12-31';

/**
 * Always summed from the stored days, never kept as a running number, so an
 * undo or a restored backup can't leave it wrong. 'qada.%' includes the
 * single 'qada.backlog' count of older versions.
 */
export async function readProgress(
  db: SqlDb,
  plan: QadaPlanRow,
  today: string,
  until = LAST_DATE,
): Promise<QadaProgress> {
  const sums = await db.get<{
    made_up: number | null;
    made_up_today: number | null;
    missed: number | null;
  }>(
    `SELECT
       SUM(CASE WHEN i.act_key LIKE 'qada.%'
         THEN json_extract(i.outcome, '$.count') END) AS made_up,
       SUM(CASE WHEN i.act_key LIKE 'qada.%' AND d.date = ?
         THEN json_extract(i.outcome, '$.count') END) AS made_up_today,
       SUM(CASE WHEN i.act_key LIKE 'fard.%'
           AND json_extract(i.outcome, '$.status') = 'missed'
           AND NOT EXISTS (SELECT 1 FROM prayer_exemptions e
             WHERE e.start_date <= d.date AND e.end_date >= d.date)
         THEN 1 END) AS missed
     FROM day_items i JOIN days d ON d.id = i.day_id
     WHERE d.date >= ? AND d.date <= ?`,
    [today, plan.start_date, until],
  );
  const madeUp = sums?.made_up ?? 0;
  const missed = sums?.missed ?? 0;
  return {
    madeUp,
    madeUpToday: sums?.made_up_today ?? 0,
    missed,
    remaining: qadaRemaining({
      estimate: plan.estimate,
      adjustment: plan.adjustment,
      missedSince: missed,
      madeUpSince: madeUp,
    }),
  };
}

/**
 * Marks the plan finished when nothing is left, and open again when a missed
 * prayer or an undo leaves something. True only when this call finished it.
 */
export async function settleQadaPlan(
  db: SqlDb,
  today: string,
): Promise<boolean> {
  const plan = await readPlanRow(db);
  if (!plan || plan.pace === null) return false;
  const { remaining } = await readProgress(db, plan, today);
  const finished = remaining === 0;
  if (finished === (plan.finished_date !== null)) return false;
  await db.run('UPDATE qada_plan SET finished_date = ? WHERE id = 1', [
    finished ? today : null,
  ]);
  return finished;
}

/**
 * When a day closes, make-ups beyond what was left stop counting: otherwise
 * they would silently cancel prayers missed later. Until then an undo still
 * works. The day itself is not touched, only the plan's correction.
 */
export async function dropQadaSurplus(db: SqlDb, day: string): Promise<void> {
  const plan = await readPlanRow(db);
  if (!plan || plan.pace === null) return;
  const { madeUp, missed } = await readProgress(db, plan, day, day);
  const left = plan.estimate + plan.adjustment + missed - madeUp;
  if (left >= 0) return;
  await db.run('UPDATE qada_plan SET adjustment = ? WHERE id = 1', [
    plan.adjustment - left,
  ]);
}
