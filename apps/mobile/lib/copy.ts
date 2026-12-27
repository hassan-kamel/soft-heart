import type { FardKey, FardStatus } from '@good-heart/core';
import {
  fardLabelsAr,
  fardStatusLabelsAr,
  type CopyCatalog,
} from './i18n/catalog-ar';
import { fardLabelsEn, fardStatusLabelsEn } from './i18n/catalog-en';
import { getLocale } from './i18n/locale-store';
import { activeCatalog, womanStatusLabels } from './i18n/woman-copy';

function activeStatusLabels(): Record<FardStatus, string> {
  const locale = getLocale();
  const labels = locale === 'en' ? fardStatusLabelsEn : fardStatusLabelsAr;
  return { ...labels, ...womanStatusLabels(locale) };
}

/**
 * Locale-aware copy. Reads always go through the active catalog so screens
 * that import `copy` keep working without a full hook migration. Prefer
 * `useCopy()` inside React trees that must re-render on switch.
 */
export const copy: CopyCatalog = new Proxy({} as CopyCatalog, {
  get(_target, prop) {
    const catalog = activeCatalog(getLocale());
    return catalog[prop as keyof CopyCatalog];
  },
});

export const fardLabels: Record<FardKey, string> = new Proxy(
  {} as Record<FardKey, string>,
  {
    get(_target, prop) {
      const labels = getLocale() === 'en' ? fardLabelsEn : fardLabelsAr;
      return labels[prop as FardKey];
    },
    ownKeys() {
      return Object.keys(fardLabelsAr);
    },
    getOwnPropertyDescriptor(_target, prop) {
      const labels = getLocale() === 'en' ? fardLabelsEn : fardLabelsAr;
      return {
        configurable: true,
        enumerable: true,
        value: labels[prop as FardKey],
      };
    },
  },
);

export const fardStatusLabels: Record<FardStatus, string> = new Proxy(
  {} as Record<FardStatus, string>,
  {
    get(_target, prop) {
      const labels = activeStatusLabels();
      return labels[prop as FardStatus];
    },
    ownKeys() {
      return Object.keys(fardStatusLabelsAr);
    },
    getOwnPropertyDescriptor(_target, prop) {
      const labels = activeStatusLabels();
      return {
        configurable: true,
        enumerable: true,
        value: labels[prop as FardStatus],
      };
    },
  },
);

export function formatMissedLine(key: FardKey): string {
  const missed = fardStatusLabels.missed;
  return `${fardLabels[key]}: ${missed}`;
}

export type { CopyCatalog };
