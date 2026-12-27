# Make-ups by Prayer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The make-up plan shows, for each of the five prayers, how many were made up and how many are
left, and saves every new make-up with the prayer it was for.

**Architecture:** The split is a set of pure functions in `packages/core`, worked out from the logged
days each time, like the total today. A day's make-up keys gain a prayer (`extra.fajr`,
`dhuhr.fajr`); existing keys keep their meaning. Schema version 3 adds one correction column for each
prayer to `qada_plan`.

**Tech Stack:** Expo SDK 57, expo-sqlite, TypeScript, zod, `tsx --test` against `node:sqlite`, npm
workspaces with turbo.

**Spec:** `docs/superpowers/specs/2026-12-27-make-ups-by-prayer-design.md`

## Global Constraints

- Branch `feat/qada-by-prayer`, one PR. Merging publishes a public release, so merge only when Hassan
  says so.
- The total left and the finish date are worked out as they are now. The five numbers always add up to
  the total.
- No stored day or row is rewritten. Migrations only add. Never change `app.goodheart.mobile`,
  `goodheart.*` keys, `good-heart.db`, or the `qalb-saleem-backup` format and file names. Backup
  `formatVersion` stays 1.
- Never use red, "behind", "owe" or "debt" for make-ups in the app's words or colors.
- The fixed share of days in a woman's estimate is never asked, shown or explained.
- Digits 0-9. Counts through `groupedNumber`. Every copy key is in `catalog-ar.ts` and
  `catalog-en.ts`, with the exact words of this plan. No religious text is added.
- Text direction through `lib/rtl`. Components from `components/ui.tsx`, `components/number-field.tsx`
  and `components/qada/sheet.tsx`.
- Prayers are always in the order of `FARD_KEYS`.
- After a core change: `npm run build --workspace=@good-heart/core`, then run mobile tests.
- Commits: Conventional Commits, header at most 72, author Hassan, no `Co-authored-by`, no em dashes.
  In a linked worktree, commit through the wrapper that clears git's variables for hooks.

Commands used below:

- `core-test F` = `npx tsx --test packages/core/test/F`
- `mobile-test F` = `cd apps/mobile && npx tsx --test test/F`

## Review Focus

1. Someone on v0.8.0 updates in the middle of the day with extras already logged → same total, same
   finish date, and today's extra can still be undone. (Task 3, `updating keeps the total`; Task 5,
   `an extra without a prayer keeps its row`.)
2. Typing a new total one digit at a time ("5", "50", "500") → the result is spread from the numbers
   the sheet opened with, not from what "5" left behind. (Task 6, `typing a total digit by digit`.)
3. More الفجر made up than owed, the day closes, then العصر is missed → العصر goes up by one and
   nothing else moves. (Task 3, `a miss after a surplus lands on its prayer`.)
4. The button on a finished prayer is tapped, reduced to 0, then tapped again when a different prayer
   has the most left → only the second is stored. (Task 4, `a card holds one prayer`.)
5. All five equal, or only four logged so far today → nobody is marked الأكثر. (Task 1, `stands out
only past a day's share`.)

## Files

| File                                             | Change                                                     |
| ------------------------------------------------ | ---------------------------------------------------------- |
| `packages/core/src/scoring/config.ts`            | Keys that name the prayer; helpers between key and prayer  |
| `packages/core/src/qada/by-prayer.ts` (new)      | The split, the surplus rule, corrections, who has the most |
| `packages/core/src/index.ts`                     | Exports                                                    |
| `apps/mobile/lib/local/db/schema-v3.ts` (new)    | Five columns                                               |
| `apps/mobile/lib/local/db/migrations.ts`         | Version 3                                                  |
| `apps/mobile/lib/local/qada-progress.ts`         | Sums for each prayer; settling a surplus when a day closes |
| `apps/mobile/lib/local/qada-plan.ts`, `index.ts` | `byPrayer` on the plan; correcting by prayer               |
| `apps/mobile/lib/types.ts`, `lib/day-store.tsx`  | The new plan field and store action                        |
| `apps/mobile/lib/qada-view.ts`                   | Button, extras and correction logic apart from the screens |
| `apps/mobile/lib/latest-save.ts`                 | Works for any value, not only a number                     |
| `apps/mobile/components/qada/*`                  | Button, Today card, extras sheet, lines for the plan page  |
| `apps/mobile/components/prayer-card.tsx`         | Passes the prayer along                                    |
| `apps/mobile/app/(app)/*`                        | `today`, `qada-plan`, `manual-check`                       |
| `README.md`, `AGENTS.md`                         | Feature line, schema rule, pictures                        |

---

### Task 1: The split in core

**Files:**

- Create: `packages/core/src/qada/by-prayer.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/qada-by-prayer.test.ts`

**Interfaces:**

- Consumes: `FARD_KEYS`, `FardKey` from `scoring/config`.
- Produces:

```ts
export type PerPrayer = Record<FardKey, number>;
export type PrayerNumbers = { owed: number; madeUp: number; left: number };
export type QadaTally = {
  /** estimate + adjustment, before it is split. May be negative. */
  base: number;
  corrections: PerPrayer;
  missed: PerPrayer;
  madeUp: PerPrayer;
  /** Older make-ups saved without a prayer. */
  unassigned: number;
};
export function perPrayer(value: (key: FardKey) => number): PerPrayer;
export function splitEvenly(total: number): PerPrayer;
export function numbersByPrayer(
  tally: QadaTally,
): Record<FardKey, PrayerNumbers>;
/** Corrections that make what is left exactly `left`. */
export function correctionsFor(tally: QadaTally, left: PerPrayer): PerPrayer;
/** The same prayers at a new total, the difference spread evenly. */
export function spreadTotal(left: PerPrayer, total: number): PerPrayer;
/** The most left; between equals, the earlier in the day. Null when none is left. */
export function mostLeft(left: PerPrayer): FardKey | null;
/** `mostLeft` when it leads every other prayer by more than `pace`, else null. */
export function standsOut(left: PerPrayer, pace: number): FardKey | null;
```

- [ ] **Step 1: Write the failing tests** (`of` builds a `PerPrayer` from five numbers in order)

```ts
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
```

And `the five always add up to the total`: for 5,000 tallies from a seeded generator (base -5 to 54,
corrections -5 to 6, counts 0 to 11), the sum of `left` equals
`max(0, base + corrections + missed - madeUp - unassigned)`, and no `left` is negative.

- [ ] **Step 2: Run to verify they fail.** `core-test qada-by-prayer.test.ts`. Expected: FAIL, no such
      module.
- [ ] **Step 3: Implement.** The surplus rule is the one part the tests don't fully fix:

```ts
/** Takes everything below zero off the prayers with the most left, one at a time. */
function level(raw: PerPrayer): PerPrayer {
  const out = perPrayer((key) => Math.max(0, raw[key]));
  let surplus = FARD_KEYS.reduce((n, key) => n + Math.max(0, -raw[key]), 0);
  for (let key = mostLeft(out); surplus > 0 && key; key = mostLeft(out)) {
    out[key] -= 1;
    surplus -= 1;
  }
  return out;
}
```

`owed = splitEvenly(base) + corrections + missed`, `raw = owed - madeUp - splitEvenly(unassigned)`,
`left = level(raw)`, `madeUp = max(0, owed - left)`. `spreadTotal` is
`level(left + splitEvenly(total - sum(left)))`.

- [ ] **Step 4: Run to verify they pass.** Same command. Expected: PASS, 8 tests.
- [ ] **Step 5: Commit.** `feat(core): split the make-up plan by prayer`

### Task 2: Make-up keys that name the prayer

**Files:**

- Modify: `packages/core/src/scoring/config.ts:61-64`, `packages/core/src/index.ts`
- Test: `packages/core/test/qada-counts.test.ts`

**Interfaces:**

- Produces:

```ts
/** `fajr`: made up with itself. `dhuhr.fajr`: الفجر made up with الظهر. */
export type QadaSlot = FardKey | 'extra';
export type QadaKey = QadaSlot | `${QadaSlot}.${FardKey}`;
export const QADA_KEYS: readonly [QadaKey, ...QadaKey[]];
export function qadaKey(slot: QadaSlot, prayer: FardKey): QadaKey;
/** Null only for `extra`, which older versions saved without a prayer. */
export function qadaPrayer(key: QadaKey): FardKey | null;
```

`QADA_KEYS` holds 31 keys: the six there are now, five `extra.*`, and 20 of one prayer with another.
`fajr.fajr` is not a key. `day-items-mapper.ts` and `qadaTotal` need no change: they already loop over
`QADA_KEYS` and cut the key after `qada.`.

- [ ] **Step 1: Write the failing tests**

```ts
test('a key says which prayer was made up', () => {
  assert.equal(qadaKey('fajr', 'fajr'), 'fajr');
  assert.equal(qadaKey('dhuhr', 'fajr'), 'dhuhr.fajr');
  assert.equal(qadaKey('extra', 'isha'), 'extra.isha');
  assert.equal(qadaPrayer('asr'), 'asr');
  assert.equal(qadaPrayer('dhuhr.fajr'), 'fajr');
  assert.equal(qadaPrayer('extra'), null);
  assert.equal(new Set(QADA_KEYS).size, 31);
  assert.equal(
    dayItemsSchema.safeParse({ qada: { 'fajr.fajr': 1 } }).success,
    false,
  );
});

test('the prayer survives storage and counts in every total', () => {
  const items: DayItems = {
    qada: { fajr: 1, 'dhuhr.fajr': 2, 'extra.isha': 3 },
  };
  assert.deepEqual(unflattenDayItems(flattenDayItems(items)).qada, items.qada);
  assert.equal(qadaTotal(items), 6);
  assert.equal(computeScore(items, man).total, 15);
  assert.equal(evaluate({ type: 'qada_backlog', min: 5 }, items), true);
});
```

- [ ] **Step 2: Run to verify they fail.** `core-test qada-counts.test.ts`. Expected: FAIL, `qadaKey` is
      not exported.
- [ ] **Step 3: Implement** the type, list and two helpers in `config.ts`, and export them.
- [ ] **Step 4: Run all core tests.** `npm test --workspace=@good-heart/core`. Expected: PASS, and every
      test that was there before is unchanged.
- [ ] **Step 5: Build core, then commit.** `feat(core): save a make-up with the prayer it was for`

### Task 3: Store and read the plan by prayer

**Files:**

- Create: `apps/mobile/lib/local/db/schema-v3.ts`
- Modify: `apps/mobile/lib/local/db/migrations.ts`, `lib/local/qada-progress.ts`,
  `lib/local/qada-plan.ts`, `lib/local/days.ts:205`, `lib/local/index.ts`, `lib/types.ts`,
  `lib/day-store.tsx`
- Test: `apps/mobile/test/local/qada-plan.test.ts`, `migrations.test.ts`, `backup.test.ts`,
  `update-safety.test.ts`

**Interfaces:**

- Consumes: Task 1 and `qadaPrayer` from Task 2.
- Produces:
  - `SCHEMA_VERSION = 3`; columns `fix_fajr`, `fix_dhuhr`, `fix_asr`, `fix_maghrib`, `fix_isha` on
    `qada_plan`, each `INTEGER NOT NULL DEFAULT 0`, added with `ALTER TABLE ... ADD COLUMN`.
  - `QadaPlan.byPrayer: Record<FardKey, PrayerNumbers>`. All other fields keep their meaning.
  - `correctQada(ctx: LocalContext, left: PerPrayer): Promise<QadaPlan>` replaces
    `correctQadaRemaining`.
  - The store's `correctPlan(left: PerPrayer): Promise<QadaPlan>` replaces `correctRemaining`.
  - `settleSurplus(db: SqlDb, day: string): Promise<void>` replaces `dropQadaSurplus`.

- [ ] **Step 1: Write the failing tests** in `qada-plan.test.ts`. Keep every existing test. Where one
      calls `correctQadaRemaining(ctx, n)`, use a test helper `correctTotal(ctx, n)` that passes
      `spreadTotal` of the plan's current numbers to `correctQada`.

```ts
const leftOf = (p: QadaPlan | null) =>
  FARD_KEYS.map((key) => p?.byPrayer[key].left);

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
```

`the five always add up to remaining`: 60 simulated days with seeded random make-ups on any key,
misses, corrections and undos, checking after every save.

In `update-safety.test.ts`, `updating keeps the total`: build a version 2 phone (schema 1 and 2, the
fixture, a plan with `estimate` 12045 and `adjustment` -45, `qada.fajr` 5, `qada.extra` 4 and
`qada.backlog` 6 on days since it started). Before migrating, take `max(0, 12045 - 45 - 15)`. After:
`remaining` equals it, the five add up to it, and every row of every version 2 table is unchanged apart
from the five new zeros. Change the version check in `version 2 adds an empty plan` to 3, and in
`migrations.test.ts` to 3.

In `backup.test.ts`: `a version 2 backup brings its plan back` drops the five columns from the row and
sets `schemaVersion: 2` before parsing, then expects them as 0. Add `a version 3 backup comes back
identical`.

- [ ] **Step 2: Run to verify they fail.** `mobile-test local/qada-plan.test.ts`. Expected: FAIL,
      `correctQada` is not exported.
- [ ] **Step 3: Implement.**
  - `readProgress` groups the `qada.%` and missed `fard.%` sums by `act_key`, builds a `QadaTally`
    (`base = estimate + adjustment`, `qada.backlog` and `qada.extra` as `unassigned`) and returns it as
    `tally` with `byPrayer`. `remaining` stays `qadaRemaining`, its adjustment now including the five
    corrections.
  - `correctQada` stores `correctionsFor(tally, left)` in one transaction, then `settleQadaPlan`.
  - `settleSurplus` returns early without a plan, without a pace, or for a day before `start_date`. It
    reads the tally up to that day and stores `correctionsFor(tally, current left)` when that differs
    from the stored corrections, which is only when some prayer went below zero.
  - `saveQadaAnswers` sets the five corrections to 0 with `adjustment`.
- [ ] **Step 4: Run all mobile tests and types.** `cd apps/mobile && npm test && npx tsc --noEmit`.
      Expected: PASS, once the store and the correction sheet call `correctPlan`. Until Task 6 the
      sheet passes `spreadTotal` of the plan's numbers, so the screen works as before.
- [ ] **Step 5: Commit.** `feat(mobile): keep the make-up plan by prayer`

### Task 4: The button on each prayer

**Files:**

- Modify: `apps/mobile/lib/qada-view.ts`, `lib/latest-save.ts`, `components/qada/use-saved-count.ts`,
  `components/qada/qada-button.tsx`, `components/prayer-card.tsx`, `app/(app)/today.tsx`, both catalogs
- Test: `apps/mobile/test/qada-view.test.ts`

**Interfaces:**

- Consumes: `QadaPlan.byPrayer`, `mostLeft`, `qadaKey`.
- Produces:

```ts
export type MadeUp = { prayer: FardKey; count: number };
/** What a prayer's card holds today; its own prayer first. */
export function madeUpWith(
  qada: DayItems['qada'],
  slot: FardKey,
): MadeUp | null;
/** Saves one prayer's make-ups on a card and clears any other there. */
export function cardPatch(slot: FardKey, made: MadeUp): DayItems['qada'];
export type QadaButtonState =
  | { kind: 'hidden' }
  | ({ kind: 'offer' } & MadeUp)
  | ({ kind: 'logged' } & MadeUp);
export function qadaButton(p: {
  plan: QadaPlan | null | undefined;
  slot: FardKey;
  status: FardStatus | null;
  made: MadeUp | null;
  locked: boolean;
}): QadaButtonState;
```

`createLatestSave<T>` and `useSavedValue<T>` take any value; `useSavedCount` stays as the number form.

- [ ] **Step 1: Write the failing tests.** Give the test's `plan` a `byPrayer`, and adapt the existing
      button tests to the new fields without weakening one. Add:

```ts
test('a finished prayer offers the one with the most left', () => {
  // Left: 0, 0, 40, 60, 60 and a pace of 5.
  assert.deepEqual(offer('asr'), { kind: 'offer', prayer: 'asr', count: 5 });
  assert.deepEqual(offer('fajr'), {
    kind: 'offer',
    prayer: 'maghrib',
    count: 5,
  });
});

test('never offers more than that prayer has left', () => {
  // Left: 0, 2, 0, 0, 0.
  assert.deepEqual(offer('dhuhr'), {
    kind: 'offer',
    prayer: 'dhuhr',
    count: 2,
  });
  assert.deepEqual(offer('isha'), { kind: 'offer', prayer: 'dhuhr', count: 2 });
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
```

- [ ] **Step 2: Run to verify they fail.** `mobile-test qada-view.test.ts`. Expected: FAIL, `cardPatch`
      is not exported.
- [ ] **Step 3: Implement.** The card keeps `{ prayer, count }` as its saved value, so a quick tap shows
      the right prayer before it is stored. Labels, where `other` is set only when the prayer isn't the
      card's own:

| Key                                   | Arabic                                                 | English                                |
| ------------------------------------- | ------------------------------------------------------ | -------------------------------------- |
| `qada.add(n)`                         | unchanged                                              | unchanged                              |
| `qada.addOther(n, prayer)`            | `+3 الفجر`                                             | `+3 Fajr`                              |
| `qada.loggedOther(n, prayer)`         | `3 الفجر`                                              | `3 Fajr`                               |
| `qada.logOtherWith(n, other, prayer)` | `قضيت 3 فوائت من الفجر مع الظهر` (counts as `logWith`) | `3 make-ups of Fajr prayed with Dhuhr` |
| `qada.howManyOther(other, prayer)`    | `كم قضيت من الفجر مع الظهر؟`                           | `How many of Fajr with Dhuhr?`         |

- [ ] **Step 4: Run all mobile tests and types.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(mobile): offer the prayer that is still left`

### Task 5: Today's card, the extras sheet and manual entry

**Files:**

- Create: `apps/mobile/components/qada/extras-sheet.tsx`
- Modify: `apps/mobile/components/qada/qada-card.tsx`, `lib/qada-view.ts`, `app/(app)/today.tsx`,
  `app/(app)/manual-check.tsx:250-268`, both catalogs
- Test: `apps/mobile/test/qada-view.test.ts`

**Interfaces:**

- Produces:

```ts
/** One row in the extras sheet and in manual entry. */
export type ExtraRow = { key: QadaKey; prayer: FardKey | null; count: number };
/** Five rows, and `extra` first when the day opened with one. */
export function extraRows(
  qada: DayItems['qada'],
  opened: DayItems['qada'],
): ExtraRow[];
export function extrasTotal(qada: DayItems['qada']): number;
```

- `ExtrasSheet({ qada, plan, onSave, onClose })`, where `onSave(key: QadaKey, count: number)`.
- `QadaCard` takes `qada` and `onSaveExtra(key, count)` in place of `extra` and `onSaveExtra(count)`.

- [ ] **Step 1: Write the failing tests**

```ts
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
});
```

- [ ] **Step 2: Run to verify they fail.** `mobile-test qada-view.test.ts`. Expected: FAIL, `extraRows`
      is not exported.
- [ ] **Step 3: Implement the logic, then the screens.**
  - **Card:** under today's progress, one line with the total left, then five tiles from
    `plan.byPrayer`. The tile of `standsOut(left, pace)` has the `brandTint` background. Tiles wrap at
    320 wide or with large text. Each tile is one accessible element: name, what is left, and الأكثر
    when it applies.
  - **Extras row:** its count and a button that opens the sheet. It stays on the day the plan finishes.
  - **Sheet:** title `أي صلاة قضيت؟`, a row for each `ExtraRow` with `CountStepper` (0 to
    `QADA_COUNT_MAX`), each saving through its own `useSavedCount`. The rows it opened with are kept
    until it closes.
  - **Manual entry:** the same rows in its card, with `Stepper`, writing to the draft. The hint and
    points line stay. Remove `addQada` and `removeQada` if nothing uses them.

| Key                  | Arabic          | English                         |
| -------------------- | --------------- | ------------------------------- |
| `qada.mostLeft`      | `الأكثر`        | `Most left`                     |
| `qada.leftOf(shown)` | `الباقي 2,349`  | `2,349 left`                    |
| `qada.whichPrayer`   | `أي صلاة قضيت؟` | `Which prayer did you make up?` |
| `qada.unassigned`    | `بلا تحديد`     | `Not specified`                 |
| `qada.addExtra`      | `إضافة`         | `Add`                           |

- [ ] **Step 4: Run all mobile tests and types.** Expected: PASS, including `english-interface` and
      `locale-copy`.
- [ ] **Step 5: Commit.** `feat(mobile): choose the prayer for extra make-ups`

### Task 6: The plan page and the correction sheet

**Files:**

- Create: `apps/mobile/components/qada/prayer-lines.tsx`
- Modify: `apps/mobile/app/(app)/qada-plan.tsx`, `lib/qada-view.ts`, both catalogs
- Test: `apps/mobile/test/qada-view.test.ts`

**Interfaces:**

- Consumes: `correctPlan` from Task 3, `standsOut`, `spreadTotal`.
- Produces:

```ts
export type Correction = {
  /** The numbers a new total is spread from. */
  base: PerPrayer;
  total: string;
  each: Record<FardKey, string>;
};
export function openCorrection(left: PerPrayer): Correction;
export function typeTotal(c: Correction, text: string): Correction;
export function typePrayer(
  c: Correction,
  key: FardKey,
  text: string,
): Correction;
/** Null when a field is empty or wrong, or the total is past REMAINING_MAX. */
export function readCorrection(c: Correction): PerPrayer | null;
```

- [ ] **Step 1: Write the failing tests**

```ts
const opened = openCorrection(perPrayer(() => 100));

test('typing a total digit by digit', () => {
  const c = ['5', '50', '505'].reduce(typeTotal, opened);
  assert.deepEqual(
    readCorrection(c),
    perPrayer(() => 101),
  );
});

test('typing one prayer moves the total', () => {
  const c = typePrayer(opened, 'fajr', '250');
  assert.equal(c.total, '650');
  // A new total now starts from the number just typed.
  assert.equal(readCorrection(typeTotal(c, '645'))?.fajr, 249);
});

test('a correction that cannot be read is not saved', () => {
  assert.equal(readCorrection(typePrayer(opened, 'asr', '')), null);
  assert.equal(readCorrection(typeTotal(opened, '200001')), null);
  assert.equal(readCorrection(typePrayer(opened, 'asr', '200000')), null);
  assert.equal(readCorrection(typeTotal(opened, '\u0660'))?.isha, 0);
});
```

- [ ] **Step 2: Run to verify they fail.** `mobile-test qada-view.test.ts`. Expected: FAIL,
      `openCorrection` is not exported.
- [ ] **Step 3: Implement the logic, then the screens.** While a prayer's field can't be read, the total
      field is empty; while the total can't be read, the five keep their last numbers.
  - **`PrayerLines({ plan })`:** a card after the total, one line for each prayer: name, the الأكثر chip
    from `standsOut`, what is left, `ProgressBar` at `madeUp / owed`, and `madeOf`. With nothing left:
    `allMade` and a full bar.
  - **Sheet:** the total first, then five fields. Save is off while `readCorrection` is null.

| Key                       | Arabic             | English               |
| ------------------------- | ------------------ | --------------------- |
| `qada.madeOf(made, owed)` | `قضيت 60 من 2,409` | `60 of 2,409 made up` |
| `qada.allMade`            | `أتممتها`          | `All made up`         |
| `qada.totalLeft`          | `المجموع`          | `Total`               |

- [ ] **Step 4: Run all mobile tests and types.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(mobile): show the make-up plan prayer by prayer`

### Task 7: Look at it, and the docs

**Files:**

- Modify: `README.md`, `AGENTS.md`, `docs/media/04-today-kept.png`, `docs/media/09-today-english.png`

- [ ] **Step 1: Walk through a browser build** (nothing from it committed), in Arabic and English, at 320
      and 390 wide: a new plan; make-ups on two prayers; a finished prayer offering another; extras for
      العشاء; a correction by total and by prayer; the finished plan. Expected: nothing cut off, no red,
      digits 0-9, the five add up to the total on every screen.
- [ ] **Step 2: Retake the two Today pictures** from that build with sample data.
- [ ] **Step 3: Docs.** README: the plan feature line says it shows what is left for each prayer.
      AGENTS.md: `qada_plan` was added in version 2 and got its corrections by prayer in version 3; a
      make-up is saved with the prayer it was for.
- [ ] **Step 4: Run everything.** `npm run verify`. Expected: exit 0.
- [ ] **Step 5: Commit.** `docs: show the make-up plan by prayer`

## After the tasks

- One review of the whole branch, checking each line of Review Focus.
- An Android test app for Hassan, with a separate identity, before asking about a merge. Hassan's phone
  already holds a plan from the earlier test app, so installing over it also tries the update.
- Not in this plan: the GitHub page, a celebration for each finished prayer, and an Android version code
  that goes up with each release.
