# Onboarding questions and the make-up prayer plan

Status: approved by Hassan, 2026-12-27. The screens are designed before any code, and
revised the same day: the onboarding is about محاسبة النفس, like the GitHub page. Builder calls are marked _(call)_.

## Why

Someone who came back to prayer after years away often knows they owe prayers, but not how many or
how to begin. Soft Heart asks a few short questions, estimates the number, and turns it into a plan
with a finish date: "pray 3 make-ups with each prayer and you finish on 24 شوال 1450 هـ, 9 مارس
2029". The plan, not the number, is the point.

In this document "make-up" means قضاء of a prayer missed before, and "owed" means still to be made
up.

The onboarding is framed as محاسبة النفس, in the words of the GitHub page: first account for what has
passed (the questions and the plan), then account for each day (Today).

## Goals

- **G1. Everyone answers once.** A new install starts with the questions. A person updating from an
  earlier version gets them too, the first time they open the new version.
- **G2. An estimate from five answers:** gender, age, age at puberty, how long they have been
  committed, and how many of the five they prayed a day before that.
- **G3. A plan they choose** from several cards, each with its finish date in Hijri and Gregorian.
- **G4. Logging in one tap** on each prayer, plus a card on Today for extra make-ups.
- **G5. A date that stays honest.** Keep to the plan and it holds; do more and it comes closer; miss
  days and it moves later.

## Non-goals

- Working out which prayers were missed. People can't remember, so it is one total.
- Editing a day that has closed. A forgotten day is logged today as extras.
- Reminders or notifications.
- The app icon and splash screen, and the Android install warning. Those are two separate jobs.

## Anti-goals (a failure even if it works)

- Shaming: no red debt counter, no "you are behind", no lost points for a skipped make-up.
- Presenting the estimate as exact, or as a religious ruling.
- Making someone who reinstalled answer everything before they can restore their backup.
- Losing or rewriting any stored day.
- Any answer leaving the phone.

## Approaches considered

- **A. Save make-ups with the day (chosen by Hassan).** The day's single make-up count
  becomes a count per prayer plus extras; the plan is one new record. One save keeps the prayer,
  points, weekly quest and plan in agreement, and backups already carry days. Cost: a closed day
  can't be corrected, so the total left can be.
- **B. A separate make-up log.** Any past day could be corrected, with a full history. Cost: make-ups
  would live in two places, because points, the quest and manual entry read the day's count.
- **C. Only a "remaining" number.** Smallest, but a wrong number could never be rebuilt. Rejected.

## Design

### 1. The questions

Shown full screen, without the tab bar, with a progress bar and a back button. A clickable
mockup was shown to Hassan on 2026-12-27; the plan cards with both dates are his request.

| Step | Question                                                     | Input                    |
| ---- | ------------------------------------------------------------ | ------------------------ |
| 0    | Welcome: the heart hadith, "حاسِب نفسك كل يوم، بقلبٍ سليم"   | Start; Restore; language |
| 0b   | "حاسِبوا أنفسَكم قبل أن تُحاسَبوا", then what we ask and why | Start                    |
| 1    | Gender                                                       | Man / Woman              |
| 2    | Age now; age at puberty                                      | Steppers                 |
| 3    | بقالك قد إيه ملتزم بالصلاة؟ (praying all five every day)     | Years and months, from 0 |
| 4    | Before that, how many prayers a day?                         | One of 0, 1, 2, 3, 4, 5  |
| 5    | The estimate and the plan cards                              | Pick a card              |
| 6    | The finish date                                              | Go to Today              |

- The questions can't be skipped.
- Step 0b says the answers stay on this phone.
- Someone updating starts at step 0b, marked as new, with a line saying their record is untouched.
  _(call)_
- Verses, hadith and sayings are copied from `apps/site/index.html` with their references. No new
  religious text is added. The finish date also shows "أحبُّ الأعمالِ إلى اللهِ أدومُها وإن قلَّ".
- The agreed screens: <https://claude.ai/artifact/3Mjfaq3nbw3VDK6o9KKZEr> (private to Hassan).
- After step 1, the wording in these screens and the plan screens matches the person's gender. The
  rest of the app keeps its wording, except the prayer status names below. _(call)_
- Starting value: puberty 14. Limits: age 7 to 100, puberty 9 to 18, commitment never longer than age
  minus puberty age. _(call)_
- Closing the app midway starts the questions again; nothing is saved until step 5 is confirmed, or
  until the estimate is zero. _(call)_
- "English" on the welcome screen uses the existing language switch, for people who can't read the
  Arabic questions. _(call)_

**Restore comes first.** On an install with nothing logged, the welcome screen offers to restore: from
the backup folder on Android, and from a file on both systems. It uses the existing restore flow. If
the backup holds a plan, the app opens on Today; if it is older, the questions start.

**Women.** Choosing "Woman" also turns off the congregation expectation (`jamaah_expected = 0`), so
praying alone no longer blocks a full day. Choosing "Man" leaves that setting as it is,
unless they are changing an earlier "Woman" answer, which turns it back on.

**Prayer points by gender.** For a woman, praying at home earns more than praying in the masjid.
Hassan's rule; the numbers mirror the ones men have today:

| Prayer, on time    | Man: points / XP | Woman: points / XP |
| ------------------ | ---------------- | ------------------ |
| `alone`, at home   | 20 / 8           | 30 / 10            |
| `jamaah`, masjid   | 30 / 10          | 20 / 8             |
| `qada` or `missed` | unchanged        | unchanged          |

- With `jamaah_expected = 0` the code already gives `alone` 30 / 10. What changes is `jamaah`, which
  goes from 30 / 10 to 20 / 8. `jamaah_expected` stays the only switch; no screen sets it today.
- A woman sees "في البيت" and "في المسجد" (At home, In the masjid) in place of "منفردة" and "جماعة"
  everywhere a prayer's status is named. The stored values stay `alone` and `jamaah`. _(call)_
- Both count in full toward the full day, streaks, badges and the garden. _(call)_
- The "Fajr in jama'ah" quest is not offered to her, the congregation rate in History becomes the
  share of prayers on time, and the day card does not list prayers at home as something to
  improve. _(call)_
- It applies from the day she answers. Closed days keep their points. _(call)_

### 2. The estimate

```text
owedDays = max(0, (age - pubertyAge) * 365 - committedYears * 365 - committedMonths * 30)
prayable = 1 for men, 1 - 72 / 365 for women
estimate = round(owedDays * (5 - prayersBefore) * prayable)
```

Example: a man aged 28, puberty at 14, committed 3 years, 2 a day before: `11 × 365 × 3 = 12,045`.

- An estimate of 0 (they prayed all five, or there is no gap) skips the plan: "ما شاء الله، لا فوائت
  عليك", then Today. No plan card appears on
  Today, even if they later mark a prayer missed. They can start a plan from Profile. _(call)_
- The screen calls the number an estimate (تقديرًا), and it can be edited later on the plan screen.
- For women, the days on which prayer is not due count as already prayed. The share is fixed; the app
  neither asks about it nor mentions it.

### 3. The plan cards

Cards for 1, 3, 5 and 10 make-ups with each prayer, plus "another number" from 1 to 20. Each shows the
make-ups per day, the length ("سنتان و شهران"), and the finish date in Hijri and Gregorian. The
1-a-prayer card starts selected, as the easiest to keep up. _(call)_

```text
perDay     = pace * 5
startToday = remaining + min(madeUpToday, perDay)
finish     = today + ceil(startToday / (perDay * prayable))
```

So the date holds still through a day on which the plan is kept, moves later after a skipped day, and
comes closer when more than the day's share is done.

For the example, starting 2026-12-27:

| Pace | Days  | Hijri                  | Gregorian     |
| ---- | ----- | ---------------------- | ------------- |
| 1    | 2,409 | 5 جمادى الأولى 1455 هـ | 1 أغسطس 2033  |
| 3    | 803   | 24 شوال 1450 هـ        | 9 مارس 2029   |
| 5    | 482   | 27 ذو القعدة 1449 هـ   | 22 أبريل 2028 |
| 10   | 241   | 23 ربيع الأول 1449 هـ  | 25 أغسطس 2027 |

### 4. What is left

```text
remaining = max(0, estimate + adjustment + missedSince - madeUpSince)
```

- `missedSince`: prayers marked missed from the plan's start date on. A prayer prayed late (`qada`
  status) is not owed. A prayer nobody logged is not counted, because the app doesn't know,
  and neither is one on an excused day (`prayer_exemptions`). _(call)_
- `madeUpSince`: every make-up on days from the start date on, uncapped.
- Days logged in the app before the plan starts don't change it; the answers already cover that time.
- It is always computed from the stored days, never kept as a running number.
- At 0, the plan is finished: one celebration, using the existing reward ceremony, then the Today card
  shows the finish date and goes away the next day. A prayer marked missed later brings it back.
  _(call)_

### 5. Logging

**On each prayer.** Once a prayer is marked prayed (in congregation, alone or late) and make-ups are
owed, its card on Today shows one button: "+5 فوائت", using the plan's pace. One tap logs them. The
button then shows what was logged, and tapping it opens a stepper to change it, down to 0. The button
isn't shown for a prayer that is unlogged or missed. Changing the prayer's status later keeps its
make-ups.

**The card on Today.** Under the five prayers:

```text
+--------------------------------------+
| خطة القضاء                       >   |
| 10 من 25 اليوم   [######----------]  |
| الباقي 12,035 صلاة                   |
| 27 ذو القعدة 1449 هـ · 22 أبريل 2028 |
| فوائت إضافية            [-]  0  [+]  |
+--------------------------------------+
```

Tapping the card opens the plan screen. The stepper adds extras to today.

**The plan screen**, a pushed screen like Badges: made up so far, what is left, the finish date, change
pace (the same cards), correct the total left, and answer the questions again. Correcting the total
sets `adjustment`. Answering again replaces the estimate and the pace and clears any correction, after
a confirmation. It keeps the start date, so everything already made up still counts. The screen is
also reachable from Profile.

**Manual entry** (`manual-check.tsx`): its "make-up prayers" stepper becomes the extras stepper, and
its limit rises from 5 to 99. Each count is limited to 99. _(call)_

**Points don't change.** The first 5 make-ups a day earn 3 points each, as now. More count toward the
plan only. The "make up five prayers" weekly quest reads the day's total.

### 6. Storage

- `DayItems` gains `qada`, a count for each of the five prayers plus `extra`, stored as `day_items`
  rows `qada.fajr` to `qada.isha` and `qada.extra`. Merging a save must keep the other counts.
- An existing `qada.backlog` row is read as `extra`. Stored rows on closed days are never rewritten.
  One helper gives the day's total, and scoring, day tier, quests and screens all use it.
- Schema version 2 adds one table, `qada_plan`, with at most one row: gender, age, puberty age,
  committed months, prayers before, estimate, adjustment, pace, start date, finished
  date, created and updated times. Pace is empty when the estimate is 0.
- **The gate:** no `qada_plan` row means the questions haven't been answered. `profile.onboarded` is
  not used, because older versions set it for other reasons.
- **Backups** include `qada_plan`. A file from schema version 1 has no such table and must still
  restore. The file's format name and version stay the same.
- **Erase all data** clears the plan too, so the questions start again.
- The formulas live in `packages/core`, tested in Node like the scoring rules.

### 7. The GitHub page

One new section on `apps/site/index.html`, after the features: "فاتتك صلوات؟ اقضِها بخطة تناسبك", with
the four example plans and both dates. It goes live with the release that has the plan, not before.

## Constraints

- Offline: no network. `no-network.test.ts` stays green.
- Arabic first, English in both catalogs, digits 0-9 everywhere. Dates use the existing Hijri helper
  and the existing Gregorian formatting.
- Migrations only add. `update-safety.test.ts` gains the version 2 step.
- Look: existing design-system colors, type and components.
- One release. The questions must not ship before the logging does.

## How we know it works

- The estimate and all four dates above come out exactly in tests, and so does a woman's estimate.
- A woman's prayer at home scores 30 and in the masjid 20; a man's scores stay as they are; a day
  closed before she answered keeps its total.
- Tests cover: plan kept for a day, day skipped, more than the share done, plan finished, prayer marked
  missed, total corrected.
- A version 1 database updates with every row intact, then shows the questions once.
- A version 1 backup restores. A version 2 backup restores with its plan and skips the questions.
- Points for a day with 25 make-ups equal those for a day with 5.
- Checked by hand in Arabic and English: new install, update, reinstall with restore, and a full day of
  logging.

## Left to the builder

- Exact wording in both catalogs, within the meaning above. Hassan checks every sentence that states a
  religious rule before release.
- Transitions, spacing and the celebration's details.
- How the code is split into files.
