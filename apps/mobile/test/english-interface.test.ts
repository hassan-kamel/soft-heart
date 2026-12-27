import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { GARDEN_STAGES, JOURNEY_STAGES } from '@good-heart/core';
import { copy } from '../lib/copy';
import { catalogAr } from '../lib/i18n/catalog-ar';
import { catalogEn } from '../lib/i18n/catalog-en';
import * as format from '../lib/format';
import { setLocale } from '../lib/i18n/locale-store';

const root = fileURLToPath(new URL('../', import.meta.url));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Code only: comments may quote Arabic or name a style. */
function code(path: string): string {
  return readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1');
}

const sources = ['app', 'components', 'lib'].flatMap((d) =>
  files(join(root, d)),
);

// Arabic that is data or already chosen by language, not interface copy.
const ARABIC_OK = new Set([
  'lib/i18n/catalog-ar.ts',
  'lib/i18n/catalog-en.ts', // the name of the Arabic language, on its button
  'lib/i18n/woman-copy.ts', // a language file too
  'lib/hijri.ts', // month names for both languages
  'lib/sound-credits.ts', // the recorded phrases themselves
  'lib/local/days.ts', // stored exemption label, never shown
]);

afterEach(() => setLocale('ar'));

test('no interface text is hard-coded in Arabic', () => {
  const hits = sources
    .map((path) => relative(root, path))
    .filter((rel) => !ARABIC_OK.has(rel))
    .filter((rel) => /[\u0600-\u06ff]/.test(code(join(root, rel))));
  assert.deepEqual(hits, []);
});

test('text direction comes from lib/rtl, not from fixed sides', () => {
  const fixed =
    /textAlign(: '|=")(right|left)|writingDirection: 'rtl'|'row-reverse'|\bdirection: 'rtl',/;
  const hits = sources
    .map((path) => relative(root, path))
    .filter((rel) => rel !== 'lib/rtl.ts')
    .filter((rel) => fixed.test(code(join(root, rel))));
  assert.deepEqual(hits, []);
});

test('dates and counts follow the language, always in digits 0-9', () => {
  const day = '2026-12-22';
  assert.equal(format.weekday(day), 'الثلاثاء');
  assert.equal(format.shortWeekday(day), 'ثلاثاء');
  assert.equal(format.gregorian(day), '22 ديسمبر 2026');
  assert.deepEqual([1, 2, 3, 11].map(copy.daysCount), [
    'يوم واحد',
    'يومان',
    '3 أيام',
    '11 يومًا',
  ]);
  assert.equal(format.progressLabel(1, 4), '1 من 4 · 25%');
  setLocale('en');
  assert.equal(format.weekday(day), 'Tuesday');
  assert.equal(format.shortWeekday(day), 'Tue');
  assert.equal(format.gregorian(day), '22 December 2026');
  assert.equal(
    format.dateRange('2026-12-20', day),
    '20 December – 22 December 2026',
  );
  assert.deepEqual([1, 2].map(copy.daysCount), ['1 day', '2 days']);
  assert.deepEqual([1, 2].map(copy.pagesCount), ['1 page', '2 pages']);
  assert.equal(format.progressLabel(1, 4), '1 of 4 · 25%');
});

test('every level and garden stage has a name in both languages', () => {
  for (const s of JOURNEY_STAGES) {
    setLocale('ar');
    assert.equal(copy.journeyStages[s.id], s.nameAr);
    setLocale('en');
    assert.match(copy.journeyStages[s.id], /^[A-Z][a-z ]+$/i);
  }
  for (const s of GARDEN_STAGES) {
    setLocale('ar');
    assert.equal(copy.gardenStageNames[s.id], s.nameAr);
    setLocale('en');
    assert.match(copy.gardenStageNames[s.id], /^[A-Z][a-z ]+$/i);
  }
});

test('the long date reads the same on an iPhone, which adds a comma', () => {
  const real = Object.getOwnPropertyDescriptor(
    Intl.DateTimeFormat.prototype,
    'format',
  )!;
  Object.defineProperty(Intl.DateTimeFormat.prototype, 'format', {
    configurable: true,
    get: () => () => '1 أغسطس، 2033',
  });
  try {
    setLocale('ar');
    assert.equal(format.gregorian('2033-08-01'), '1 أغسطس 2033');
  } finally {
    Object.defineProperty(Intl.DateTimeFormat.prototype, 'format', real);
  }
});

test('the first questions explain each quotation in English', () => {
  const { onboarding: en } = catalogEn;
  const { onboarding: ar } = catalogAr;
  for (const key of ['heartHadith', 'umarSaying', 'deedsHadith'] as const)
    assert.equal(en[key], ar[key], 'the Arabic text itself never changes');
  assert.equal(
    en.heartMeaning,
    '"Truly, in the body there is a piece of flesh. If it is sound, the whole body is sound; if it is corrupt, the whole body is corrupt. Truly, it is the heart."',
  );
  assert.equal(
    en.umarMeaning,
    '"Take account of yourselves before you are taken to account, and weigh yourselves before you are weighed."',
  );
  assert.equal(
    en.deedsMeaning,
    '"The most beloved deeds to Allah are the most constant, even if small."',
  );
  for (const key of ['heartMeaning', 'umarMeaning', 'deedsMeaning'] as const)
    assert.equal(ar[key], '', 'Arabic readers need no translation');
  const steps = code(join(root, 'components/onboarding/steps.tsx'));
  const quotes = steps.match(/<Quote\b[\s\S]*?\/>/g) ?? [];
  assert.equal(quotes.length, 4);
  for (const quote of quotes) assert.match(quote, /meaning=\{t\.\w+Meaning\}/);
});

test('missed prayers are never something a person owes', () => {
  const english = code(join(root, 'lib/i18n/catalog-en.ts'));
  const strings = english.match(/'[^'\n]*'|`[^`]*`/g) ?? [];
  assert.deepEqual(
    strings.filter((s) => /\b(owe[ds]?|owing|debts?)\b/i.test(s)),
    [],
  );
  assert.equal(
    catalogEn.onboarding.beforeAll,
    'Five prayers every day: none to make up.',
  );
  assert.equal(
    catalogEn.onboarding.noneBody,
    'By your answers, you have no prayers to make up. From today, we take account of ourselves every day.',
  );
});
