# The make-up plan, prayer by prayer

Status: waiting for Hassan's approval, 2026-12-27. Builder calls are marked _(call)_.

Builds on `2026-12-27-onboarding-and-qada-plan-design.md`, released in v0.8.0. It replaces that
design's non-goal "one total".

## Why

The plan shows one total: 11,445 left. It doesn't say which prayers those are. Hassan wants a person to
see, for each of the five prayers, how many they made up and how many are left, and which prayer has
the most left.

## Goals

- **G1.** The plan page and the card on Today show what is left for each prayer. The plan page also
  shows what was made up.
- **G2.** The prayer with the most left stands out, once one really does.
- **G3.** Every new make-up is saved with the prayer it was for.
- **G4.** The five numbers always add up to the total, and the total and finish date are worked out as
  they are now.
- **G5.** Someone already on a plan keeps everything they logged.

## Non-goals

- New questions. Hassan's choice: people can't remember which prayers they missed, so the estimate is
  split evenly.
- A different pace for each prayer.
- Celebrating each prayer as it is finished. It can come later. _(call)_
- A graph over time, reminders, or changes to points and badges.
- Editing a closed day.

## Anti-goals (a failure even if it works)

- Five numbers that don't add up to the total.
- Red, "behind", or any word for debt. "الأكثر" is a fact, not a warning.
- Rewriting a stored day.
- The even split presented as knowledge. It is part of the estimate, and it can be corrected.

## Approaches considered

**Where the prayer comes from**

- **Split evenly (chosen by Hassan).** No new question. The numbers start equal and separate as people
  log and miss prayers.
- **Ask which prayers they used to pray.** Closer to the truth for those who remember; changes the
  questions and asks everyone again.
- **Ask about each prayer.** Most exact, longest.

**Extra make-ups**

- **Choose the prayer (chosen by Hassan).** One more tap, always true.
- **Count them for the prayer with the most left.** One tap, but it can say الفجر when they prayed
  العشاء.

**How it is stored** _(call)_

- **Work it out from the logged days (chosen).** A make-up is saved with its prayer in the day, and
  the five numbers are added up from the days each time. An undo or a restored backup can't leave them
  wrong. This is how the total already works.
- **Keep five running numbers in the plan.** Simpler to read, but one missed update stays wrong
  for good.

## Design

### 1. The plan page

Under the total, a card with the five prayers in the order of the day:

```text
+--------------------------------------+
| الفجر  (الأكثر)          الباقي 2,349 |
| [#---------------------------------] |
| قضيت 60 من 2,409                     |
|--------------------------------------|
| الظهر                    الباقي 2,289 |
| [##--------------------------------] |
| قضيت 120 من 2,409                    |
|  ... العصر، المغرب، العشاء            |
+--------------------------------------+
```

- A prayer with nothing left shows "أتممتها" and a full bar. _(call)_
- The order never changes, so the eye finds each prayer in its place. _(call)_
- **الأكثر** appears on one prayer only when it has more left than each of the others by more than one
  day's share (the pace). Without that margin, العشاء would be marked every evening only because it is
  logged last. _(call)_

### 2. The card on Today

- Five small tiles replace the single "remaining" number, one for each prayer with what is left. The
  tile marked الأكثر is pale green. The total moves to one line above them.
- The finish date stays.
- **فوائت إضافية** becomes a row that shows today's extra count and opens a sheet: "أي صلاة قضيت؟",
  with the five prayers, what is left of each, and its own − and +. Each tap saves at once, as now.

### 3. The button on each prayer

| What is left              | The button on الظهر | Saved as          |
| ------------------------- | ------------------- | ----------------- |
| الظهر has some left       | +3 فوائت            | الظهر             |
| الظهر has none, others do | +3 الفجر            | الفجر, with الظهر |
| Nothing is left           | hidden              |                   |

- The other prayer offered is the one with the most left; between equals, the earlier in the day.
- It offers no more than that prayer has left.
- This keeps the day's share, and so the finish date, when one prayer is finished before the others.
- Once logged, the button shows the count, and the other prayer's name if it was for another. Tapping
  it changes that same count, as now. A prayer's card holds make-ups for one prayer a day.

### 4. Manual entry

Its single extras stepper becomes five, one for each prayer. As now, it saves only what was changed on
that screen.

### 5. The numbers

```text
base     = estimate + adjustment
share    = base / 5, any remainder going one each to the prayers in the order of the day
owed     = share + the prayer's own correction + times it was marked missed since the start
made     = its make-ups since the start + its even part of older extras with no prayer
left     = owed - made
```

- **Older extras** were saved without a prayer. They are shared evenly, in the same way.
- **More made up than owed:** if a prayer falls below zero, it shows 0 and the surplus is taken off the
  prayers with the most left, one at a time. The total would otherwise be wrong.
- When a day closes, that result is stored in the prayers' corrections, so a prayer missed later is
  added to that prayer and not swallowed by an old surplus. Until then an undo still works. This widens
  what the app already does for the total.
- "Made up" on the page is `owed - left`, so each line agrees with itself.
- **Answering the questions again** gives a new even split and clears all corrections. What was logged
  still counts for its prayer.

Example: 12,045 missed is 2,409 each. After 60 الفجر, 120 الظهر, 120 العصر, 150 المغرب and 150 العشاء,
what is left is 2,349, 2,289, 2,289, 2,259 and 2,259, together 11,445.

### 6. Correcting

"تصحيح" opens one sheet with the total and the five prayers.

- Changing a prayer changes the total.
- Changing the total spreads the difference evenly, and no prayer goes below 0. _(call)_
- The total keeps its limit of 200,000.

### 7. Storage

- A day's make-up keys keep their meaning: `qada.fajr` is الفجر made up with الفجر. New keys name the
  prayer when it isn't the same: `qada.extra.fajr` (outside prayer times) and `qada.dhuhr.fajr` (الفجر
  made up with الظهر). `qada.extra` and `qada.backlog` are still read, and no longer written by new
  entries.
- Everything that uses the day's total (points, the weekly quest, the day's level) adds the new keys
  through the one helper that exists.
- Schema version 3 adds five columns to `qada_plan`, one correction for each prayer, starting at 0. No
  stored row is rewritten.
- **Backups:** files from versions 1 and 2 restore. A file from version 3 is refused by v0.8.0 with the
  existing "newer version" message. The format name and version don't change.

### 8. Words

New texts are labels only; no religious sentence is added.

| Arabic           | English                       |
| ---------------- | ----------------------------- |
| الأكثر           | Most left                     |
| الباقي 2,349     | 2,349 left                    |
| قضيت 60 من 2,409 | 60 of 2,409 made up           |
| أتممتها          | All made up                   |
| أي صلاة قضيت؟    | Which prayer did you make up? |
| المجموع          | Total                         |
| بلا تحديد        | Not specified                 |

"بلا تحديد" is a row in the extras sheet, shown only on the day someone updates with an extra already
logged, so it can still be undone. _(call)_

## Constraints

- Offline, digits 0 to 9, Arabic and English, both text directions, no hard-coded Arabic.
- Screen readers hear one phrase for each prayer: its name, what is left, and الأكثر when it applies.
- Fits a phone 320 wide: the five tiles wrap or shrink, and nothing is cut off.

## Tests

- The five always add up to the total: random plans, make-ups, misses, corrections and undos.
- Updating from v0.8.0 keeps the same total and finish date, with every stored day unchanged.
- Backups from schema versions 1 and 2 restore; one from version 3 comes back identical.
- A surplus, then a closed day, then a missed prayer: the miss lands on that prayer.
- The button when its prayer is finished, when all are finished, and when one is left.
- الأكثر: not shown when equal, nor after only four of today's prayers are logged.
- Points, the weekly quest and the day's level read the same totals as before.

## Left to the builder

Spacing, sizes and motion within the design system; file layout; the README pictures; and how the sheet
looks with large text.
