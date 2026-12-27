import type { FardStatus, Locale } from '@good-heart/core';
import { catalogAr, type CopyCatalog } from './catalog-ar';
import { catalogEn } from './catalog-en';

/**
 * A woman's prayers are named by place, at home or in the masjid, and what
 * counts for her is praying on time, not in congregation. These replace the
 * few words of the catalogs that say otherwise.
 */
const womanAr: Partial<CopyCatalog> = {
  jamaahPrayers: 'صلوات في وقتها',
  howStreaks: [
    'اليوم الكامل: الخمس في وقتها مع السنن والأذكار.',
    ...catalogAr.howStreaks.slice(1),
  ],
  jamaah: 'في وقتها',
  jamaahRate: 'نسبة الصلاة في وقتها',
  celebratePerfectBody: (n) =>
    `صلّيتِ الخمس في وقتها وأتممتِ يومك. سلسلة اليوم الكامل الآن ${n}.`,
  prayerResults: {
    ...catalogAr.prayerResults,
    jamaah: 'في المسجد',
    alone: 'في البيت',
  },
  jamaahCount: (n) => `${n} في المسجد`,
  aloneCount: (n) => `${n} في البيت`,
  prayedInJamaah: (prayers) => `${prayers} في وقتها`,
  prayedAlone: (prayer) => `${prayer} في البيت`,
};

const womanEn: Partial<CopyCatalog> = {
  jamaahPrayers: 'Prayers on time',
  howStreaks: [
    'Perfect day: all five on time with sunnah and adhkar.',
    ...catalogEn.howStreaks.slice(1),
  ],
  jamaah: 'On time',
  jamaahRate: 'On-time rate',
  celebratePerfectBody: (n) =>
    `All five on time and your day complete. Perfect-day streak: ${n}.`,
  prayerResults: {
    ...catalogEn.prayerResults,
    jamaah: 'in the masjid',
    alone: 'at home',
  },
  jamaahCount: (n) => `${n} in the masjid`,
  aloneCount: (n) => `${n} at home`,
  prayedInJamaah: (prayers) => `${prayers} on time`,
  prayedAlone: (prayer) => `${prayer} at home`,
};

const womanCatalogs: Record<Locale, CopyCatalog> = {
  ar: { ...catalogAr, ...womanAr },
  en: { ...catalogEn, ...womanEn },
};

const womanStatuses: Record<Locale, Partial<Record<FardStatus, string>>> = {
  ar: { alone: 'في البيت', jamaah: 'في المسجد' },
  en: { alone: 'At home', jamaah: 'In the masjid' },
};

let active = false;
const listeners = new Set<() => void>();

export function getWomanCopy(): boolean {
  return active;
}

/** Set from the profile whenever it loads or changes. */
export function setWomanCopy(on: boolean): void {
  if (on === active) return;
  active = on;
  for (const listener of listeners) listener();
}

export function subscribeWomanCopy(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function activeCatalog(locale: Locale): CopyCatalog {
  if (active) return womanCatalogs[locale];
  return locale === 'en' ? catalogEn : catalogAr;
}

export function womanStatusLabels(
  locale: Locale,
): Partial<Record<FardStatus, string>> {
  return active ? womanStatuses[locale] : {};
}
