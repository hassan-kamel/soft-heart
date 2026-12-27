# Onboarding and Make-up Plan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On first open, Soft Heart asks a few questions, estimates the prayers a person owes, and
gives them a plan with a finish date that they follow with one tap per prayer. Prayer points follow
gender.

**Architecture:** All rules (estimate, finish date, points, counts) are pure functions in
`packages/core`. The phone stores one `qada_plan` row (schema version 2) and make-up counts inside
the day; what is left is always computed from stored days. The questions replace the tabs while no
`qada_plan` row exists, so update, erase and restore all work through one check.

**Tech Stack:** Expo SDK 57, expo-router, expo-sqlite, TypeScript, zod, `tsx --test` against
`node:sqlite`, npm workspaces with turbo.

**Spec:** `docs/superpowers/specs/2026-12-27-onboarding-and-qada-plan-design.md`

## Global Constraints

- Start after [PR 11](https://github.com/hassan-kamel/soft-heart/pull/11) (voice removal) is merged.
  Branch `feat/onboarding-qada-plan` from main, with this plan and the spec on it. Tasks 1 to 10 are
  one PR: the questions must not ship before the logging.
- Offline: `apps/mobile/test/no-network.test.ts` stays green. No answer leaves the phone.
- Digits 0-9 everywhere. Hijri dates through `hijriLong`, Gregorian through `gregorian`.
- Every new copy key exists in `catalog-ar.ts` and `catalog-en.ts`. Arabic is fixed below; English is
  the implementer's, in the same plain tone. No religious text beyond what this plan quotes.
- The fixed share of days for women is never asked about, shown, or explained in the app.
- Never use red, "behind", or "debt" wording for make-ups.
- Migrations only add. Rows of closed days are never rewritten.
- Never change `app.goodheart.mobile`, `goodheart.*` keys, `good-heart.db`, or the
  `qalb-saleem-backup` format and file names. Backup `formatVersion` stays 1.
- Look: components from `components/ui.tsx`, `components/motion.tsx` and
  `components/gamification.tsx`. The screens to match are on the
  [canvas](https://claude.ai/artifact/3Mjfaq3nbw3VDK6o9KKZEr).
- After a core change: `npm run build --workspace=@good-heart/core`, then run mobile tests.
- Commits: Conventional Commits, header at most 72, author Hassan, no `Co-authored-by`, no em dashes.
  Commit without a pathspec. In a linked worktree the hook tests damage the shared git config unless
  the hook clears git's variables first (`unset $(git rev-parse --local-env-vars)`); use a normal
  checkout, or that wrapper through `core.hooksPath`.

Commands used below:

- `core-test F` = `npx tsx --test packages/core/test/F`
- `mobile-test F` = `cd apps/mobile && npx tsx --test test/F`

## Review Focus

1. Someone who already logged prayers today updates and answers "Woman" → today's points are
   recomputed, earlier days keep their totals. (Task 5, `answering rescores today only`.)
2. An old day card opened after answering "Woman" → its parts still add up to its stored total.
   (Task 5, `a closed day's breakdown adds up to its stored total`.)
3. Loading the plan fails → an error with retry, never the questions, which would overwrite a plan.
   (Task 7, `gate shows an error, not the questions, when loading fails`.)
4. Age set below puberty age, or commitment longer than the years since puberty → nothing owed, never
   a negative number. (Task 3, `never negative`.)
5. Make-ups finish, one is undone, then logged again on the same day → one celebration. (Task 8,
   `celebrates once per day`.)

## Files

| File                                          | Responsibility                                       |
| --------------------------------------------- | ---------------------------------------------------- |
| `packages/core/src/qada/plan.ts` (new)        | Estimate, finish date, remaining, limits             |
| `packages/core/src/scoring/config.ts`         | `qada` counts in `DayItems`, `qadaTotal`, points     |
| `apps/mobile/lib/local/db/schema-v2.ts` (new) | The `qada_plan` table                                |
| `apps/mobile/lib/local/qada-plan.ts` (new)    | Reads and writes the plan; computes what is left     |
| `apps/mobile/lib/i18n/woman-copy.ts` (new)    | Prayer status wording for women                      |
| `apps/mobile/lib/onboarding-flow.ts` (new)    | Steps and answers as a pure reducer                  |
| `apps/mobile/components/onboarding/` (new)    | `flow.tsx`, `steps.tsx`, `restore.tsx`               |
| `apps/mobile/components/qada/` (new)          | `plan-cards.tsx`, `qada-button.tsx`, `qada-card.tsx` |
| `apps/mobile/app/(app)/qada-plan.tsx` (new)   | The plan screen                                      |
| `apps/mobile/app/(app)/qada-setup.tsx` (new)  | Answer the questions again                           |

---

### Task 1: Prayer points by gender (core)

**Files:**

- Modify: `packages/core/src/scoring/config.ts`, `packages/core/src/journey/xp-config.ts`,
  `packages/core/src/journey/compute-day-xp.ts`, `packages/core/src/quests/offer.ts`,
  `packages/core/src/index.ts`
- Test: `packages/core/test/gender-points.test.ts`; fix the `jamaahExpected: false` expectations in
  `scoring.golden.test.ts` and `privacy.twin.test.ts` where they assume `jamaah` is 30

**Interfaces:**

- Consumes: `ScoreCtx.jamaahExpected` (false means a woman; no other screen sets it).
- Produces: `questTemplatesFor(jamaahExpected: boolean): readonly QuestTemplate[]`;
  `PRAYER_XP.fardJamaahNoJamaahExpected = 8`.

- [ ] **Step 1: Write the failing tests**

```ts
test('a woman earns more at home than in the masjid', () => {
  assert.equal(fardScorePoints('alone', false), 30);
  assert.equal(fardScorePoints('jamaah', false), 20);
});
test('a man’s points stay as they are', () => {
  assert.equal(fardScorePoints('jamaah', true), 30);
  assert.equal(fardScorePoints('alone', true), 20);
});
test('late and missed cost the same for both', () => {
  for (const s of ['qada', 'missed'] as const)
    assert.equal(fardScorePoints(s, true), fardScorePoints(s, false));
});
test('XP mirrors the points', () => {
  // computeDayXp over { fard: { fajr: status } }; sum of the prayer entries
  assert.equal(xp('alone', false), 10);
  assert.equal(xp('jamaah', false), 8);
  assert.equal(xp('jamaah', true), 10);
  assert.equal(xp('alone', true), 8);
});
test('both places count for a full day', () => {
  // perfect(status): maxDayItems() with all five fard set to status
  assert.equal(isPerfect(perfect('alone'), woman), true);
  assert.equal(isPerfect(perfect('jamaah'), woman), true);
});
test('the Fajr in congregation quest is not offered to a woman', () => {
  const keys = (j: boolean) => questTemplatesFor(j).map((t) => t.key);
  assert.equal(keys(false).includes('d.fajr_jamaah'), false);
  assert.deepEqual(
    keys(true),
    QUEST_TEMPLATES.map((t) => t.key),
  );
});
```

- [ ] **Step 2:** Run `core-test gender-points.test.ts`. Expected: FAIL (`jamaah` is 30, no export).
- [ ] **Step 3: Implement.** `fardScorePoints`: `jamaah` returns `jamaahExpected ? 30 : 20`. `fardXp`:
      the same switch with the new constant. `fardCompletion` in `consistency/strength.ts` does not
      change. `templateByKey` still finds every quest, so one picked earlier still completes.
- [ ] **Step 4:** Build core, run `npm test --workspace=@good-heart/core`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(core): score a woman's prayer at home above the masjid`

### Task 2: Make-up counts per prayer (core, and the two screens that read the old field)

**Files:**

- Modify: `packages/core/src/scoring/config.ts`, `scoring/compute-score.ts`, `scoring/day-tier.ts`,
  `quests/evaluate.ts`, `days/day-items-mapper.ts`, `index.ts` (all in `packages/core/src`);
  `apps/mobile/lib/day-model.ts:257`, `apps/mobile/app/(app)/manual-check.tsx`
- Test: `packages/core/test/qada-counts.test.ts`; update `day-items-mapper.test.ts`, `quests.test.ts`

**Interfaces:**

- Produces: `QADA_KEYS = [...FARD_KEYS, 'extra'] as const`, `type QadaKey`, `QADA_COUNT_MAX = 99`,
  `DayItems.qada?: Partial<Record<QadaKey, number>>` (integers 0 to 99), and
  `qadaTotal(items: DayItems): number`. `DayItems.qadaBacklog` is removed.
  `ScoreResult.parts.qadaBacklog` keeps its name.

- [ ] **Step 1: Write the failing tests**

```ts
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
  const row = { actKey: 'qada.backlog', outcome: { count: 4 }, points: 0 };
  assert.deepEqual(unflattenDayItems([row]).qada, { extra: 4 });
});
test('saving one prayer’s count keeps the others', () => {
  const merged = mergeDayItems(
    { qada: { fajr: 5, extra: 2 } },
    { qada: { dhuhr: 3 } },
  );
  assert.deepEqual(merged.qada, { fajr: 5, extra: 2, dhuhr: 3 });
});
test('a count set to 0 leaves no row', () => {
  assert.deepEqual(flattenDayItems({ qada: { fajr: 0 } }), []);
});
test('25 make-ups earn what 5 earn', () => {
  const day = (n: number) => computeScore({ qada: { fajr: n } }, man).total;
  assert.equal(day(5), 15);
  assert.equal(day(25), 15);
});
test('the weekly quest reads the day’s total', () => {
  const items = { qada: { fajr: 3, extra: 2 } };
  assert.equal(evaluate({ type: 'qada_backlog', min: 5 }, items), true);
});
test('counts above 99 are refused', () => {
  assert.equal(
    dayItemsSchema.safeParse({ qada: { fajr: 100 } }).success,
    false,
  );
});
```

- [ ] **Step 2:** Run `core-test qada-counts.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** If both `qada.backlog` and `qada.extra` rows exist, add them. `isPresent`
      uses `qadaTotal(items) > 0`.
- [ ] **Step 4: Manual entry.** The stepper edits `draft.qada.extra` (keeping the other counts),
      `max` is `QADA_COUNT_MAX`. `qadaHint` becomes "صلوات فائتة قضيتها في غير وقت الصلاة";
      `qadaEach` says the first 5 a day earn points. `actCount` uses `qadaTotal`.
- [ ] **Step 5:** Build core, run `npm run typecheck && npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(core): count make-up prayers per prayer`

### Task 3: The estimate and the finish date (core)

**Files:**

- Create: `packages/core/src/qada/plan.ts`; Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/qada-plan.test.ts`

**Interfaces:**

- Produces:

```ts
export type Gender = 'man' | 'woman';
export type QadaAnswers = {
  gender: Gender;
  age: number;
  pubertyAge: number;
  committedMonths: number; // years * 12 + months
  prayersBefore: number; // 0 to 5
};
export const QADA_LIMITS = {
  age: [7, 100],
  pubertyAge: [9, 18],
  pace: [1, 20],
} as const;
export const QADA_PACES = [1, 3, 5, 10] as const;
export const DEFAULT_PUBERTY_AGE = 14;
export function maxCommittedMonths(age: number, pubertyAge: number): number;
export function estimateOwed(a: QadaAnswers): number;
export function qadaRemaining(p: {
  estimate: number;
  adjustment: number;
  missedSince: number;
  madeUpSince: number;
}): number;
export function planFinish(p: {
  remaining: number;
  madeUpToday: number;
  pace: number;
  gender: Gender;
  today: string;
}): { days: number; date: string };
/** Rounded months (days / 30.44, at least 1), as years and months. */
export function planLength(days: number): { years: number; months: number };
```

- [ ] **Step 1: Write the failing tests**

```ts
const man: QadaAnswers = {
  gender: 'man',
  age: 28,
  pubertyAge: 14,
  committedMonths: 36,
  prayersBefore: 2,
};
const today = '2026-12-27';

test('the spec’s example', () => {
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
});
test('the four dates, for a man and a woman', () => {
  const expected = [
    [1, 2409, '2033-08-01'],
    [3, 803, '2029-03-09'],
    [5, 482, '2028-04-22'],
    [10, 241, '2027-08-25'],
  ] as const;
  for (const gender of ['man', 'woman'] as const)
    for (const [pace, days, date] of expected) {
      const remaining = estimateOwed({ ...man, gender });
      assert.deepEqual(
        planFinish({ remaining, madeUpToday: 0, pace, gender, today }),
        { days, date },
      );
    }
});
test('the date holds, slips and comes closer', () => {
  const at = (remaining: number, madeUpToday: number, day: string) =>
    planFinish({ remaining, madeUpToday, pace: 5, gender: 'man', today: day })
      .date;
  assert.equal(at(12020, 25, today), '2028-04-22'); // plan kept today
  assert.equal(at(12020, 0, '2026-12-28'), '2028-04-22'); // and the next morning
  assert.equal(at(12045, 0, '2026-12-28'), '2028-04-23'); // a day skipped
  assert.equal(at(11995, 50, today), '2028-04-21'); // twice the share
});
test('lengths', () => {
  assert.deepEqual(planLength(2409), { years: 6, months: 7 });
  assert.deepEqual(planLength(803), { years: 2, months: 2 });
  assert.deepEqual(planLength(3), { years: 0, months: 1 });
});
```

- [ ] **Step 2:** Run `core-test qada-plan.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Keep the share as integers, `PRAYABLE_DAYS = { man: 365, woman: 293 }` out
      of 365, so nothing rounds twice: `days = ceil(start * 365 / (pace * 5 * PRAYABLE_DAYS[gender]))`.
      Its comment says only "days of the year that count toward the plan".
- [ ] **Step 4:** Run the test, then build core. Expected: PASS.
- [ ] **Step 5: Commit** `feat(core): estimate owed prayers and the finish date`

### Task 4: Store the plan, back it up, erase it

**Files:**

- Create: `apps/mobile/lib/local/db/schema-v2.ts`
- Modify: `apps/mobile/lib/local/db/migrations.ts`, `apps/mobile/lib/local/backup.ts`,
  `apps/mobile/lib/local/index.ts` (`eraseAllData`)
- Test: `test/local/migrations.test.ts`, `update-safety.test.ts`, `backup.test.ts`,
  `empty-install.test.ts`

**Interfaces:**

- Produces: `SCHEMA_VERSION = 2`, `type TableName = V1TableName | 'qada_plan'`,
  `ALL_TABLES: readonly TableName[]` (V1_TABLES, then `qada_plan`). `Backup.tables` is
  `Record<TableName, BackupRow[]>`.

- [ ] **Step 1: Write the failing tests**

```ts
// update-safety.test.ts
test('version 2 adds an empty plan and touches nothing else', async () => {
  const db = await v1Phone();
  const before = await snapshot(db);
  await migrate(db);
  assert.deepEqual(await snapshot(db), before);
  assert.deepEqual(await db.all('SELECT * FROM qada_plan'), []);
});
// backup.test.ts
test('a version 1 backup restores with no plan', async () => {
  // export, delete tables.qada_plan, set schemaVersion 1, parse, import
  assert.equal(parsed.ok, true);
  assert.deepEqual(await ctx.db.all('SELECT * FROM qada_plan'), []);
});
test('a version 1 backup clears a plan already on the phone', async () => {
  /* same file, imported over a phone with a plan: the table ends empty */
});
test('a version 2 backup brings its plan back', async () => {
  /* insert a row, export, import into a new ctx: rows are deepEqual */
});
test('a version 2 file without its plan table is refused', () => {
  assert.deepEqual(parsed, { ok: false, reason: 'invalid_shape' });
});
```

Change `parseBackup rejects schemaVersion 2` to version 3, the exported version to 2, and the table
list check in `migrations.test.ts` to `ALL_TABLES`.

- [ ] **Step 2:** Run the four files. Expected: FAIL.
- [ ] **Step 3: Add the table.** In its own transaction for `current < 2`:

```sql
CREATE TABLE qada_plan (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  gender TEXT NOT NULL CHECK (gender IN ('man', 'woman')),
  age INTEGER NOT NULL,
  puberty_age INTEGER NOT NULL,
  committed_months INTEGER NOT NULL,
  prayers_before INTEGER NOT NULL CHECK (prayers_before BETWEEN 0 AND 5),
  estimate INTEGER NOT NULL CHECK (estimate >= 0),
  adjustment INTEGER NOT NULL DEFAULT 0,
  pace INTEGER CHECK (pace BETWEEN 1 AND 20),
  start_date TEXT NOT NULL,
  finished_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

- [ ] **Step 4: Backup and erase.** `parseBackup` requires V1_TABLES, requires `qada_plan` from
      schema 2, and fills `[]` for schema 1. Add
      `finished_date` to `DATE_COLUMNS`; `start_date` is there. More than one plan row is `invalid_shape`. Import, export and `eraseAllData`
      loop over `ALL_TABLES`.
- [ ] **Step 5:** Run all of `test/local/`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(mobile): store the make-up plan`

### Task 5: Read and change the plan on the phone

**Files:**

- Create: `apps/mobile/lib/local/qada-plan.ts`
- Modify: `apps/mobile/lib/local/days.ts`, `quests.ts`, `history.ts`, `index.ts`;
  `apps/mobile/lib/types.ts`
- Test: `test/local/qada-plan.test.ts`; add cases to `days.test.ts`, `quests.test.ts`,
  `history.test.ts`

**Interfaces:**

- Consumes: Tasks 1 to 4.
- Produces, in `qada-plan.ts` (each also exported without `ctx` from `lib/local/index.ts`):

```ts
export type QadaPlan = QadaAnswers & {
  estimate: number;
  /** null: nothing was owed, so there is no plan to follow. */
  pace: number | null;
  startDate: string;
  finishedDate: string | null;
  today: string;
  madeUp: number;
  madeUpToday: number;
  remaining: number;
  /** null when pace is null or remaining is 0. */
  finish: { days: number; date: string } | null;
};
export function getQadaPlan(ctx: LocalContext): Promise<QadaPlan | null>;
export function saveQadaAnswers(
  ctx: LocalContext,
  answers: QadaAnswers,
  pace: number | null,
): Promise<QadaPlan>;
export function setQadaPace(ctx: LocalContext, pace: number): Promise<QadaPlan>;
export function correctQadaRemaining(
  ctx: LocalContext,
  remaining: number,
): Promise<QadaPlan>;
/** Sets or clears finished_date; true when this call finished the plan. */
export function settleQadaPlan(ctx: LocalContext, db: SqlDb): Promise<boolean>;
```

- `DayPatchResult.qadaFinished?: true`.
- `rescoreToday(ctx, hooks): Promise<void>` in `days.ts`.

- [ ] **Step 1: Write the failing tests** (`makeCtx('2026-12-27T10:00:00Z')`, the man from Task 3,
      pace 5; `log(items)` is `patchDayItems` for the current day)

```ts
test('no answers yet', async () => {
  assert.equal(await getQadaPlan(ctx), null);
});
test('a plan starts today', async () => {
  const p = await saveQadaAnswers(ctx, man, 5);
  assert.equal(p.remaining, 12045);
  assert.deepEqual(p.finish, { days: 482, date: '2028-04-22' });
});
test('make-ups count down and a missed prayer counts up', async () => {
  await log({ qada: { fajr: 5, extra: 5 }, fard: { asr: 'missed' } });
  const p = await getQadaPlan(ctx);
  assert.equal(p?.madeUp, 10);
  assert.equal(p?.madeUpToday, 10);
  assert.equal(p?.remaining, 12036);
});
test('a late prayer and an unlogged one are not owed', async () => {
  await log({ fard: { fajr: 'qada' } });
  assert.equal((await getQadaPlan(ctx))?.remaining, 12045);
});
test('a missed prayer on an excused day is not owed', async () => {
  /* prayer_exemptions row over today, then missed: 12045 */
});
test('days before the plan do not count', async () => {
  /* log missed and qada on 12-26, move the clock to 12-27, save: 12045 */
});
test('a skipped day moves the date by one', async () => {
  ctx.setNow('2026-12-28T10:00:00Z');
  assert.equal((await getQadaPlan(ctx))?.finish?.date, '2028-04-23');
});
test('correcting the total holds after more make-ups', async () => {
  await log({ qada: { extra: 10 } });
  assert.equal((await correctQadaRemaining(ctx, 500)).remaining, 500);
  await log({ qada: { extra: 15 } });
  assert.equal((await getQadaPlan(ctx))?.remaining, 495);
});
test('answering again keeps the start date and what was made up', async () => {
  await log({ qada: { extra: 10 } });
  await correctQadaRemaining(ctx, 500);
  ctx.setNow('2027-01-10T10:00:00Z');
  const p = await saveQadaAnswers(ctx, man, 3);
  assert.equal(p.startDate, '2026-12-27');
  assert.equal(p.remaining, 12035);
  assert.equal(p.pace, 3);
});
test('finishing, then a missed prayer brings the plan back', async () => {
  await correctQadaRemaining(ctx, 5);
  const saved = await log({ qada: { fajr: 5 } });
  assert.equal(saved.qadaFinished, true);
  assert.equal((await getQadaPlan(ctx))?.finishedDate, '2026-12-27');
  await log({ fard: { isha: 'missed' } });
  const p = await getQadaPlan(ctx);
  assert.equal(p?.finishedDate, null);
  assert.equal(p?.remaining, 1);
});
test('nothing owed: saved without a pace', async () => {
  const p = await saveQadaAnswers(ctx, { ...man, prayersBefore: 5 }, null);
  assert.equal(p.pace, null);
  assert.equal(p.finish, null);
});
test('gender sets the prayer rule, and changing it back restores it', async () => {
  // woman: jamaahExpected false; then man: true
  // man with no earlier woman answer: the stored value is left alone
});
test('answering rescores today only', async () => {
  // 12-26: fajr jamaah, total 30, closes. 12-27: fajr jamaah, total 30.
  await saveQadaAnswers(ctx, { ...man, gender: 'woman' }, 5);
  assert.equal((await getDay(ctx, '2026-12-27')).total, 20);
  assert.equal((await getDay(ctx, '2026-12-26')).total, 30);
});
// days.test.ts
test('a closed day’s breakdown adds up to its stored total', async () => {
  // same setup: the parts of 12-26, less fardPenalty, sum to 30
});
// quests.test.ts: over 60 days, d.fajr_jamaah is never offered to a woman
// history.test.ts: a woman with fajr alone and dhuhr jamaah has jamaahRate 40 for the day
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Implement `qada-plan.ts`.** Sums come from `day_items` joined to `days` with
      `date >= start_date`: `qada.%` rows (including `qada.backlog`) and `fard.%` rows whose status is
      `missed`, skipping dates inside `prayer_exemptions`. `adjustment` is set so that
      `estimate + adjustment + missed - madeUp` equals the wanted number. `saveQadaAnswers` writes the
      plan and `jamaah_expected` in one transaction, then calls `rescoreToday`. Correcting to 0 sets
      `finished_date` and celebrates nothing.
- [ ] **Step 4: Implement the day changes.** `patchDayItems` calls `settleQadaPlan` inside its
      transaction. `rescoreToday` re-saves today with an empty patch when today has items. In
      `toPastDay`, when `locked_at` is set, move the difference between `day.total` and the computed
      total into `breakdown.fard`.
- [ ] **Step 5: Quests and history.** `offersFor` takes `questTemplatesFor(profile.jamaahExpected)` in
      both `getQuests` and `pickQuest`. `dayStats` counts `jamaah` and `alone` when
      `jamaahExpected` is false; the field names stay.
- [ ] **Step 6:** Run `npm test --workspace=@good-heart/mobile`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(mobile): keep the make-up plan up to date with each day`

Past days are read with the current rule by the full-day streak, as today, so a woman's earlier days
at home can now count as full. That is intended; points and XP of closed days do not move.

### Task 6: Words for a woman's prayers

**Files:**

- Create: `apps/mobile/lib/i18n/woman-copy.ts`
- Modify: `apps/mobile/lib/copy.ts`, `lib/i18n/locale-context.tsx`, `lib/day-store.tsx`,
  `app/(app)/scorecard.tsx`
- Test: `apps/mobile/test/woman-copy.test.ts`

**Interfaces:**

- Produces: `setWomanCopy(on: boolean): void`, `getWomanCopy(): boolean`,
  `subscribeWomanCopy(fn: () => void): () => void`,
  `activeCatalog(locale: Locale): CopyCatalog` (merged once per locale), and
  `womanStatusLabels(locale: Locale): Partial<Record<FardStatus, string>>`.

| Key                                   | Arabic                                                              |
| ------------------------------------- | ------------------------------------------------------------------- |
| status `alone`, `prayerResults.alone` | في البيت                                                            |
| status `jamaah`, same in results      | في المسجد                                                           |
| `aloneCount(n)`, `jamaahCount(n)`     | `${n} في البيت`, `${n} في المسجد`                                   |
| `jamaahPrayers`, `jamaah` (History)   | صلوات في وقتها, في وقتها                                            |
| `jamaahRate`                          | نسبة الصلاة في وقتها                                                |
| `prayedInJamaah(names)`               | `${names} في وقتها`                                                 |
| `prayedAlone(prayer)`                 | `${prayer} في البيت`                                                |
| `howStreaks[0]`                       | اليوم الكامل: الخمس في وقتها مع السنن والأذكار.                     |
| `celebratePerfectBody(n)`             | `صلّيتِ الخمس في وقتها وأتممتِ يومك. سلسلة اليوم الكامل الآن ${n}.` |

- [ ] **Step 1: Write the failing tests**

```ts
test('statuses follow gender in both languages', () => {
  setWomanCopy(true);
  assert.equal(fardStatusLabels.alone, 'في البيت');
  assert.equal(fardStatusLabels.jamaah, 'في المسجد');
  assert.equal(copy.prayerResults.missed, catalogAr.prayerResults.missed);
  setLocale('en');
  assert.equal(fardStatusLabels.alone, 'At home');
  assert.equal(fardStatusLabels.jamaah, 'In the masjid');
  setWomanCopy(false);
  setLocale('ar');
  assert.equal(fardStatusLabels.alone, 'منفردة');
});
test('no congregation word is left for a woman', () => {
  // every string of the merged Arabic catalog, functions called with (1), except
  // quest.d.fajr_jamaah, setJamaahGoal: none matches /جماعة|منفرد/
});
```

- [ ] **Step 2:** Run `mobile-test woman-copy.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Both the `copy` proxy and `LocaleProvider` read `activeCatalog`;
      the provider subscribes to the switch so screens re-render. The day store calls
      `setWomanCopy(me.jamaahExpected === false)` before it sets state.
- [ ] **Step 4: Day card.** When `jamaahExpected` is false, prayers `alone` and `jamaah` together form
      the met requirement and the counter, and no `prayedAlone` line is listed.
- [ ] **Step 5:** Run the mobile tests. Expected: PASS.
- [ ] **Step 6: Commit** `feat(mobile): name a woman's prayers by place`

### Task 7: The questions

**Files:**

- Create: `apps/mobile/lib/onboarding-flow.ts`, `apps/mobile/components/onboarding/flow.tsx`,
  `steps.tsx`, `restore.tsx`, `apps/mobile/components/qada/plan-cards.tsx`
- Modify: `apps/mobile/lib/day-store.tsx`, `apps/mobile/app/(app)/_layout.tsx`, both catalogs
- Test: `apps/mobile/test/onboarding-flow.test.ts`; rewrite the first test of `first-launch.test.ts`

**Interfaces:**

- Consumes: `QadaPlan`, `saveQadaAnswers`, `estimateOwed`, `planFinish`, `planLength`.
- Produces:

```ts
export type FlowKind = 'new' | 'update' | 'again';
export type Step =
  | 'welcome'
  | 'intro'
  | 'gender'
  | 'age'
  | 'since'
  | 'before'
  | 'plan'
  | 'finish'
  | 'none';
export type FlowState = {
  kind: FlowKind;
  step: Step;
  gender: Gender | null;
  age: number;
  pubertyAge: number;
  years: number;
  months: number;
  prayersBefore: number | null;
  pace: number;
};
export function startFlow(kind: FlowKind, from?: QadaAnswers): FlowState;
export function answer(s: FlowState, patch: Partial<FlowState>): FlowState; // clamps
export function canContinue(s: FlowState): boolean;
export function next(s: FlowState): FlowState;
export function back(s: FlowState): FlowState | null; // null: leave the flow
export function toAnswers(s: FlowState): QadaAnswers;
export function progress(s: FlowState): { step: number; of: 5 } | null;
export type Gate = 'loading' | 'error' | 'questions' | 'app';
export function gateFor(p: {
  loading: boolean;
  error: string | null;
  plan: QadaPlan | null | undefined;
}): Gate;
```

- The day store gains `plan: QadaPlan | null | undefined` (undefined until loaded),
  `savePlan(answers, pace)`, `setPace(pace)` and `correctRemaining(n)`. Each calls `requestBackup()`
  and refreshes. `save` reloads the plan with the streaks.
- `<PlanCards remaining madeUpToday gender today value onChange />`: `QADA_PACES`, then "another
  number" from 1 to 20.
- `<OnboardingFlow kind onDone />`.

- [ ] **Step 1: Write the failing tests**

```ts
test('a new install walks through every step', () => {
  // welcome, intro, gender, age, since, before, plan, finish
});
test('an update starts at the reason, and again starts at gender', () => {
  assert.equal(startFlow('update').step, 'intro');
  assert.equal(startFlow('again', man).step, 'gender');
  assert.equal(startFlow('again', man).age, 28);
});
test('nothing is preselected where the answer is personal', () => {
  const s = startFlow('new');
  assert.equal(s.gender, null);
  assert.equal(s.prayersBefore, null);
  assert.equal(canContinue({ ...s, step: 'gender' }), false);
  assert.equal(canContinue({ ...s, step: 'before' }), false);
  assert.equal(s.pubertyAge, 14);
  assert.equal(s.pace, 1);
});
test('praying all five before skips the plan', () => {
  // from 'before' with prayersBefore 5: next is 'none'
});
test('commitment never passes the years since puberty', () => {
  // age 20, puberty 14, years 9, months 5: years 6, months 0
  // lowering the age later clamps it again
});
test('back leaves only from the first step', () => {
  assert.equal(back(startFlow('new')), null);
  assert.equal(back(startFlow('update')), null);
});
test('gate shows an error, not the questions, when loading fails', () => {
  const g = (p: Parameters<typeof gateFor>[0]) => gateFor(p);
  assert.equal(g({ loading: false, error: 'x', plan: undefined }), 'error');
  assert.equal(g({ loading: true, error: null, plan: undefined }), 'loading');
  assert.equal(g({ loading: false, error: null, plan: null }), 'questions');
  // a plan already loaded, then a failed refresh
  assert.equal(g({ loading: false, error: 'x', plan: aPlan }), 'app');
});
// first-launch.test.ts
test('the questions come before the tabs', () => {
  // _layout.tsx uses gateFor and renders OnboardingFlow
});
```

`age` starts at 25, an implementer's default that the person changes. A loaded plan with a later
refresh error stays `'app'`.

- [ ] **Step 2:** Run the two files. Expected: FAIL.
- [ ] **Step 3: Implement the reducer and the store changes.**
- [ ] **Step 4: Add the Arabic copy** exactly as below. `(ة)` marks the form for a woman; the rest is
      shared. Verses and sayings also go in the English catalog as they are.

| Step    | Text                                                                                                                                                                                                                              |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| all     | Eyebrow: محاسبة ما مضى (not on the plan step). Buttons: التالي, رجوع. Progress: الخطوة n من 5                                                                                                                                     |
| welcome | The heart hadith and "متفق عليه", from `apps/site/index.html`. Title: حاسِب نفسك كل يوم، بقلبٍ سليم. Body: سجّل صلواتك الخمس ووردك من القرآن في دقيقة، وشاهد تقدّمك يكبر يومًا بعد يوم. Buttons: ابدأ, لدي نسخة احتياطية, English |
| intro   | Omar's saying and its source, from the same page. Title: نبدأ بما مضى. 1 ما مضى: 4 أسئلة تقدّر ما فاتك من الصلوات، ثم تختار خطة لقضائه. 2 كل يوم: تحاسب نفسك في دقيقة: الصلوات والقرآن والأذكار. Button: ابدأ المحاسبة            |
| intro   | Note: إجاباتك تبقى على هاتفك فقط. For an update: label جديد في قلب سليم, and before the note: سجلّك وسلاسلك وشاراتك كما هي.                                                                                                       |
| gender  | رجل أم امرأة؟ / لنخاطبك بالصيغة الصحيحة ونحسب بدقة. / رجل, امرأة                                                                                                                                                                  |
| age     | كم عمرك؟ (ة: كم عمركِ؟) / الصلاة تجب من سن البلوغ، فمنه يبدأ الحساب. / العمر الآن, العمر عند البلوغ (تقريبًا)                                                                                                                     |
| since   | بقالك قد إيه ملتزم بالصلاة؟ (ة: ملتزمة) / منذ متى تصلي الخمس كل يوم؟ (ة: تصلين) / سنوات, شهور. Quick picks: بدأت الآن, 6 شهور, سنة, 3 سنوات                                                                                       |
| before  | قبل ذلك، كم صلاة كنت تصلي في اليوم؟ (ة: كنتِ تصلين) / رقم تقريبي يكفي. / 1 to 5, and: لم أكن أصلي · 0. Note: أي n فوائت في اليوم قبل الالتزام. For 5: خمس صلوات كل يوم: لا فوائت عليك.                                            |
| plan    | اختر خطتك (ة: اختاري) / ما فاتك تقديرًا n. Card: n مع كل صلاة, the length, n فائتة يوميًا, both dates. Last: عدد آخر مع كل صلاة. Button: ابدأ الخطة (ة: ابدئي)                                                                    |
| finish  | إن واصلت خطتك، تنتهي بإذن الله في (ة: واصلتِ, تنتهين) / the dates / n مع كل صلاة, the length, تقريبًا / يتحرك التاريخ مع ما تقضيه فعلًا: يقترب إن زدت، ويتأخر إن فاتك يوم. ويمكن تغيير الخطة في أي وقت.                           |
| finish  | «أحبُّ الأعمالِ إلى اللهِ أدومُها وإن قلَّ», متفق عليه. Buttons: إلى صلوات اليوم, تغيير الخطة                                                                                                                                     |
| none    | ما شاء الله / بحسب إجاباتك، لا فوائت عليك. ومن اليوم، نحاسب أنفسنا كل يوم. / the same hadith / إلى صلوات اليوم                                                                                                                    |

Counted words, as catalog functions: `qadaCount(n)`: فائتة واحدة, فائتتان, `3 فوائت`, `11 فائتة`.
`planLengthText(years, months)`: سنة, سنتان, `3 سنوات`, `11 سنة`; شهر, شهران, `3 شهور`, `11 شهرًا`;
joined with " و", so 803 days reads "سنتان وشهران". Test 1, 2, 3, 11 and 482 days ("سنة و4 شهور").

- [ ] **Step 5: Build the screens and the gate.** `AppLayout` chooses by `gateFor`; the questions
      replace `Tabs`, and once shown they stay until `onDone`, because saving the plan already turns the
      gate to `'app'` before the finish date is seen. The kind is `'new'` when `checkEmptyInstall()` is true, else `'update'`. The plan
      is saved when the plan step is confirmed, or on arriving at `none` (pace null), while the flow
      keeps showing `finish` or `none` until its button is pressed. A failed save keeps the person on
      the step with `copy.saveFailed`. Android's back button calls `back`. "English" uses `setLocale`.
- [ ] **Step 6: Restore.** `restore.tsx` offers the backup folder (Android, reusing
      `chooseBackupFolder`, `findLatestBackup`, `restoreFromFolder`) and a file (`pickBackupFile`,
      `restoreData`), each with the existing summary and confirm button, then `refresh()`. With a plan
      in the backup the gate opens the app; without one the flow restarts as `'update'`.
- [ ] **Step 7:** Run typecheck and the mobile tests. Expected: PASS.
- [ ] **Step 8: Look at it** on a phone or simulator in both languages, for a man and a woman, with
      large text on: no clipped text, every control at least 44 high, back works on each step.
- [ ] **Step 9: Commit** `feat(mobile): ask the onboarding questions on first open`

### Task 8: Log make-ups on Today

**Files:**

- Create: `apps/mobile/components/qada/qada-button.tsx`, `qada-card.tsx`, `apps/mobile/lib/qada-view.ts`
- Modify: `apps/mobile/components/prayer-card.tsx`, `reward-host.tsx`, `app/(app)/today.tsx`,
  both catalogs
- Test: `apps/mobile/test/qada-view.test.ts`

**Interfaces:**

- Produces:

```ts
export type QadaButtonState =
  | { kind: 'hidden' }
  | { kind: 'offer'; add: number }
  | { kind: 'logged'; count: number };
export function qadaButton(p: {
  plan: QadaPlan | null | undefined;
  status: FardStatus | null;
  count: number;
  locked: boolean;
}): QadaButtonState;
export function qadaCardKind(
  plan: QadaPlan | null | undefined,
): 'hidden' | 'active' | 'finished';
export function shouldCelebrateQada(p: {
  finished: boolean;
  date: string;
  celebratedOn: string | null;
}): boolean;
```

- [ ] **Step 1: Write the failing tests**

```ts
test('offered only on a prayed prayer', () => {
  for (const status of ['jamaah', 'alone', 'qada'] as const)
    assert.deepEqual(button({ status }), { kind: 'offer', add: 5 });
  for (const status of [null, 'missed'] as const)
    assert.deepEqual(button({ status }), { kind: 'hidden' });
});
test('hidden without a plan, on a closed day, and when nothing is left', () => {
  /* plan null; pace null; locked; remaining 0 with count 0 */
});
test('what was logged stays visible and editable after the last one', () => {
  assert.deepEqual(button({ remaining: 0, count: 5 }), {
    kind: 'logged',
    count: 5,
  });
});
test('the last tap never offers more than is left', () => {
  assert.deepEqual(button({ remaining: 3 }), { kind: 'offer', add: 3 });
});
test('the card shows the finish on its day, then goes away', () => {
  /* finishedDate === today: 'finished'; earlier: 'hidden'; pace null: 'hidden' */
});
test('celebrates once per day', () => {
  const at = (celebratedOn: string | null) =>
    shouldCelebrateQada({ finished: true, date: '2026-12-27', celebratedOn });
  assert.equal(at(null), true);
  assert.equal(at('2026-12-27'), false);
});
```

- [ ] **Step 2:** Run it. Expected: FAIL. Then implement `qada-view.ts`; expected: PASS.
- [ ] **Step 3: The prayer card.** The points move from the chip into the status line ("جماعة · +30"),
      with `FloatUp` still rising from there. In the chip's place goes the button: "+5 فوائت" outlined,
      then "5 فوائت" filled with a check. Tapping the filled one opens a stepper row under the
      header, "كم قضيت مع الظهر؟", from 0 to 99. It is a sibling of the header's pressable, not nested
      in it. Labels for screen readers: "قضيت 5 فوائت مع الفجر", and with "، تعديل" once logged. It saves
      `{ qada: { [key]: n } }`.
- [ ] **Step 4: The plan card**, after the five prayers: title خطة القضاء with a chevron to
      `/(app)/qada-plan`; "10 من 25 اليوم" with a progress bar; then "بقي 15", "أتممت خطة اليوم" or
      "زيادة 5 تقرّب التاريخ"; الباقي n صلاة; "تنتهي بإذن الله" with both dates; and the stepper
      فوائت إضافية, في غير وقت الصلاة, saving `{ qada: { extra: n } }`. When finished: أتممت ما فاتك and
      the two dates of `finishedDate`.
- [ ] **Step 5: The celebration.** `RewardHost` adds one when `lastSave.qadaFinished` and
      `shouldCelebrateQada`, storing the date under `goodheart.qada-celebrated.v1`, sound `perfect`:
      أتممت ما فاتك / `n صلاة قضيتها بفضل الله. تقبّل الله منك، وثبّتك على الصلاة.` / الحمد لله.
- [ ] **Step 6:** Run typecheck and the mobile tests, then check Today on a phone or simulator: log, change
      to 0, close and reopen the app, and compare with the canvas. Expected: counts hold.
- [ ] **Step 7: Commit** `feat(mobile): log make-up prayers on today`

### Task 9: The plan screen

**Files:**

- Create: `apps/mobile/app/(app)/qada-plan.tsx`, `apps/mobile/app/(app)/qada-setup.tsx`
- Modify: `apps/mobile/app/(app)/_layout.tsx` (`HIDDEN`), `app/(app)/profile.tsx`, both catalogs
- Test: add cases to `apps/mobile/test/back-navigation.test.ts` and `qada-view.test.ts`

**Interfaces:**

- Consumes: the store's `plan`, `setPace`, `correctRemaining`; `PlanCards`; `OnboardingFlow` with kind
  `'again'`.
- Produces: `profileQadaEntry(plan: QadaPlan | null | undefined): 'plan' | 'start' | 'hidden'`.

- [ ] **Step 1: Write the failing tests**

```ts
test('back from the plan returns to where it was opened', () => {
  assert.deepEqual(walkBack('qada-plan'), ['today']);
  assert.deepEqual(walkBack('profile', 'qada-plan'), ['profile', 'today']);
});
test('Profile opens the plan, or starts one', () => {
  /* pace set: 'plan'; pace null: 'start'; undefined: 'hidden' */
});
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Build the plan screen.** قضيت حتى الآن (`madeUp`) and الباقي; تنتهي بإذن الله في with both
      dates and the length; "5 مع كل صلاة, 25 فائتة يوميًا" with تغيير, which shows `PlanCards` and
      حفظ الخطة; "ما فاتك: n, تقديرًا، وتعديله متاح" with تصحيح; أسئلة البداية, يبقى ما قضيته محفوظًا, with
      إعادة الإجابة; and the line ما يفوتك من اليوم يُضاف إلى الباقي، وما تقضيه يُخصم منه.
      تصحيح is a number field titled "كم الباقي عليك؟", whole numbers from 0 to 200,000, with حفظ. Arabic-Indic
      digits typed on the keyboard are read as 0-9.
- [ ] **Step 4: Answer again.** `qada-setup` runs the flow as `'again'` with the stored answers. Before
      saving over a plan it asks once: "ستُحسب خطتك من جديد. ما قضيته يبقى محفوظًا." with متابعة and إلغاء.
      Leaving early changes nothing.
- [ ] **Step 5: Profile.** A row خطة القضاء opens the plan, or `qada-setup` when pace is null.
- [ ] **Step 6:** Run typecheck and the mobile tests. Expected: PASS. Check each action on a device.
- [ ] **Step 7: Commit** `feat(mobile): add the make-up plan screen`

### Task 10: Documents and the full check

**Files:**

- Modify: `README.md:14`, `AGENTS.md`, `docs/media/*`

- [ ] **Step 1: Documents.** README: a new install opens on a few questions, then Today; one line on the
      plan. AGENTS: `qada_plan` is schema version 2, and the share for women is never shown.
- [ ] **Step 2:** Run `npm run verify`. Expected: every step passes.
- [ ] **Step 3: By hand, in Arabic and English:** a new install, for a man and a woman; an update over a
      build of 0.5.1 with logged days (questions appear once, record intact); erase, then restore a
      0.5.1 backup (questions appear) and a new one (straight to Today); a full day of logging past
      midnight; phone in airplane mode throughout.
- [ ] **Step 4: Retake the README screenshots and demo.** The current ones still show the review tab
      and the voice hint. Add the plan cards screen.
- [ ] **Step 5: Hassan reads every religious sentence** in both languages. Do not merge before that.
- [ ] **Step 6: Commit** `docs: describe the onboarding and the make-up plan`

### Task 11: The GitHub page section (its own PR)

**Files:**

- Modify: `apps/site/index.html`, `apps/site/style.css`

Branch `docs/site-make-up-plan`. A merge to main puts it live, so merge it only after the release with
the plan is out.

- [ ] **Step 1: Add the section** after the features, matching "New section for the GitHub page" on the
      canvas. Eyebrow محاسبة ما مضى; title فاتتك صلوات؟ اقضِها بخطة تناسبك; body "4 أسئلة قصيرة تقدّر ما فاتك،
      ثم تختار كم تقضي مع كل صلاة، وترى يوم الانتهاء بالهجري والميلادي. وتسجّل ما قضيته بضغطة واحدة."; the
      أدومها hadith; the note "مثال: 12,045 صلاة فائتة، والبداية 27 ديسمبر 2026"; and the four plans with the
      lengths and dates of the spec's table.
- [ ] **Step 2:** Open the page at 1280 and 390 wide. Expected: no sideways scroll, four cards in a row on
      desktop, dates on one line.
- [ ] **Step 3:** The hadith now appears twice on the page; remove it from the features heading.
- [ ] **Step 4: Commit** `docs(site): show the make-up plan`
