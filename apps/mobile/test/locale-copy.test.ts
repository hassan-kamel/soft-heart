import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { catalogAr } from '../lib/i18n/catalog-ar';
import { catalogEn } from '../lib/i18n/catalog-en';
import { copy, fardLabels } from '../lib/copy';
import { setLocale } from '../lib/i18n/locale-store';

describe('locale catalogs', () => {
  test('ar and en expose the same key set', () => {
    const keys = (catalog: object): string[] =>
      Object.entries(catalog)
        .flatMap(([key, value]) =>
          value && typeof value === 'object' && !Array.isArray(value)
            ? keys(value).map((inner) => `${key}.${inner}`)
            : [key],
        )
        .sort();
    assert.deepEqual(keys(catalogEn), keys(catalogAr));
  });

  test('copy proxy and fard labels follow setLocale', () => {
    setLocale('ar');
    assert.equal(copy.today, catalogAr.today);
    assert.equal(fardLabels.fajr, 'الفجر');
    setLocale('en');
    assert.equal(copy.today, catalogEn.today);
    assert.equal(fardLabels.fajr, 'Fajr');
    assert.equal(copy.prayerTimes, catalogEn.prayerTimes);
    setLocale('ar');
  });
});
