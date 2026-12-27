import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { copy, fardStatusLabels } from '../lib/copy';
import { fardOptions, jamaahCount } from '../lib/day-model';
import { catalogAr } from '../lib/i18n/catalog-ar';
import { catalogEn } from '../lib/i18n/catalog-en';
import { setLocale } from '../lib/i18n/locale-store';
import {
  activeCatalog,
  setWomanCopy,
  subscribeWomanCopy,
} from '../lib/i18n/woman-copy';

afterEach(() => {
  setWomanCopy(false);
  setLocale('ar');
});

test('statuses follow gender in both languages', () => {
  setWomanCopy(true);
  assert.equal(fardStatusLabels.alone, 'في البيت');
  assert.equal(fardStatusLabels.jamaah, 'في المسجد');
  assert.equal(fardStatusLabels.missed, 'فاتتني');
  assert.deepEqual(
    fardOptions().map((o) => o.label),
    ['فاتتني', 'في البيت', 'في المسجد'],
  );
  assert.equal(copy.prayerResults.alone, 'في البيت');
  assert.equal(copy.prayerResults.missed, catalogAr.prayerResults.missed);
  setLocale('en');
  assert.equal(fardStatusLabels.alone, 'At home');
  assert.equal(fardStatusLabels.jamaah, 'In the masjid');
  setWomanCopy(false);
  assert.equal(fardStatusLabels.alone, 'Alone');
  setLocale('ar');
  assert.equal(fardStatusLabels.alone, 'منفردة');
});

test('the catalog screens read is the same object until something changes', () => {
  assert.equal(activeCatalog('ar'), catalogAr);
  assert.equal(activeCatalog('en'), catalogEn);
  setWomanCopy(true);
  assert.notEqual(activeCatalog('ar'), catalogAr);
  assert.equal(activeCatalog('ar'), activeCatalog('ar'));
});

test('screens hear about the change once', () => {
  let heard = 0;
  const stop = subscribeWomanCopy(() => {
    heard += 1;
  });
  setWomanCopy(true);
  setWomanCopy(true);
  assert.equal(heard, 1);
  stop();
  setWomanCopy(false);
  assert.equal(heard, 1);
});

/** Every string a catalog can show, with functions called on 1. */
function strings(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    try {
      return strings((value as (...a: number[]) => unknown)(1, 1, 1), path);
    } catch {
      return [[path, String(value)]];
    }
  }
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([k, v]) => strings(v, `${path}.${k}`));
}

test('no congregation word is left for a woman', () => {
  setWomanCopy(true);
  // The quest is never offered to her, and no screen reads the goal.
  const unused = /quest\.d\.fajr_jamaah$|setJamaahGoal$/;
  const left = (locale: 'ar' | 'en', words: RegExp) =>
    strings(activeCatalog(locale), '')
      .filter(([path, text]) => words.test(text) && !unused.test(path))
      .map(([path]) => path);
  assert.deepEqual(left('ar', /جماعة|منفرد/), []);
  assert.deepEqual(left('en', /jama.ah|\balone\b/i), []);
});

test('her prayers on time are counted together', () => {
  const items = {
    fard: { fajr: 'alone', dhuhr: 'jamaah', asr: 'missed' },
  } as const;
  assert.equal(jamaahCount(items, true), 1);
  assert.equal(jamaahCount(items, false), 2);
});
