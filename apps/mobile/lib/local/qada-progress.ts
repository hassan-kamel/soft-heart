import {
  FARD_KEYS,
  correctionsFor,
  numbersByPrayer,
  perPrayer,
  qadaPrayer,
  qadaRemaining,
  type FardKey,
  type Gender,
  type PerPrayer,
  type PrayerNumbers,
  type QadaKey,
  type QadaTally,
} from '@good-heart/core';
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
} & Record<`fix_${FardKey}`, number>;

export type QadaProgress = {
  madeUp: number;
  madeUpToday: number;
  missed: number;
  remaining: number;
  byPrayer: Record<FardKey, PrayerNumbers>;
  /** What `byPrayer` was worked out from. */
  tally: QadaTally;
};

export async function readPlanRow(db: SqlDb): Promise<QadaPlanRow | null> {
  return db.get<QadaPlanRow>('SELECT * FROM qada_plan WHERE id = 1');
}

const LAST_DATE = '9999-12-31';

const sumOf = (n: PerPrayer) =>
  FARD_KEYS.reduce((total, key) => total + n[key], 0);

type ItemSum = { act_key: string; total: number; today: number };

/** The prayer a stored make-up was for; null when it was saved without one. */
function prayerOf(actKey: string): FardKey | null {
  const key = actKey.slice('qada.'.length);
  return key === 'backlog' ? null : qadaPrayer(key as QadaKey);
}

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
  const sums = await db.all<ItemSum>(
    `SELECT act_key, SUM(n) AS total,
       SUM(CASE WHEN date = ? THEN n ELSE 0 END) AS today
     FROM (
       SELECT i.act_key, d.date, CASE WHEN i.act_key LIKE 'qada.%'
         THEN json_extract(i.outcome, '$.count') ELSE 1 END AS n
       FROM day_items i JOIN days d ON d.id = i.day_id
       WHERE d.date >= ? AND d.date <= ? AND (
         i.act_key LIKE 'qada.%'
         OR (i.act_key LIKE 'fard.%'
           AND json_extract(i.outcome, '$.status') = 'missed'
           AND NOT EXISTS (SELECT 1 FROM prayer_exemptions e
             WHERE e.start_date <= d.date AND e.end_date >= d.date))
       )
     ) GROUP BY act_key`,
    [today, plan.start_date, until],
  );
  const madeUp = sums.filter((row) => row.act_key.startsWith('qada.'));
  const missed = perPrayer(
    (key) => sums.find((row) => row.act_key === `fard.${key}`)?.total ?? 0,
  );
  const add = (rows: ItemSum[], column: 'total' | 'today') =>
    rows.reduce((sum, row) => sum + row[column], 0);
  const madeUpOf = (prayer: FardKey | null) =>
    add(
      madeUp.filter((row) => prayerOf(row.act_key) === prayer),
      'total',
    );

  const corrections = perPrayer((key) => plan[`fix_${key}`]);
  const tally: QadaTally = {
    base: plan.estimate + plan.adjustment,
    corrections,
    missed,
    madeUp: perPrayer(madeUpOf),
    unassigned: madeUpOf(null),
  };
  const all = { madeUp: add(madeUp, 'total'), missed: sumOf(missed) };
  return {
    ...all,
    madeUpToday: add(madeUp, 'today'),
    remaining: qadaRemaining({
      estimate: plan.estimate,
      adjustment: plan.adjustment + sumOf(corrections),
      missedSince: all.missed,
      madeUpSince: all.madeUp,
    }),
    byPrayer: numbersByPrayer(tally),
    tally,
  };
}

export async function saveCorrections(
  db: SqlDb,
  corrections: PerPrayer,
): Promise<void> {
  const columns = FARD_KEYS.map((key) => `fix_${key} = ?`).join(', ');
  await db.run(
    `UPDATE qada_plan SET ${columns} WHERE id = 1`,
    FARD_KEYS.map((key) => corrections[key]),
  );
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
 * When a day closes, make-ups beyond what a prayer owed settle where they were
 * counted. Otherwise they would silently cancel prayers missed later. Until
 * then an undo still works. The day itself is not touched, only the plan's
 * corrections.
 */
export async function settleSurplus(db: SqlDb, day: string): Promise<void> {
  const plan = await readPlanRow(db);
  if (!plan || plan.pace === null || day < plan.start_date) return;
  const { byPrayer, tally } = await readProgress(db, plan, day, day);
  const settled = correctionsFor(
    tally,
    perPrayer((key) => byPrayer[key].left),
  );
  if (FARD_KEYS.every((key) => settled[key] === tally.corrections[key])) return;
  await saveCorrections(db, settled);
}
