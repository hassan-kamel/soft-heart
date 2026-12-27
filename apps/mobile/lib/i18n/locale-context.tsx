import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { directionOf, type Locale } from '@good-heart/core';
import type { CopyCatalog } from './catalog-ar';
import {
  getLocale,
  hydrateLocale,
  setLocale as writeLocale,
  subscribeLocale,
} from './locale-store';
import { syncNativeDirection } from './native-direction';
import { activeCatalog, subscribeWomanCopy } from './woman-copy';

type LocaleContextValue = {
  locale: Locale;
  direction: 'rtl' | 'ltr';
  copy: CopyCatalog;
  setLocale: (locale: Locale) => { needsRestart: boolean };
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

/** Call once at root so the first paint uses stored/device locale. */
hydrateLocale();

export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getLocale,
    () => 'ar' as Locale,
  );
  // Changes with the language, and with the wording for a woman.
  const catalog = useSyncExternalStore(subscribeWomanCopy, () =>
    activeCatalog(locale),
  );
  const setLocale = useCallback((next: Locale) => {
    writeLocale(next);
    return { needsRestart: syncNativeDirection(next) };
  }, []);
  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      direction: directionOf(locale),
      copy: catalog,
      setLocale,
    }),
    [locale, catalog, setLocale],
  );
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    // Safe fallback for modules rendered outside the provider (tests / early boot).
    const locale = getLocale();
    return {
      locale,
      direction: directionOf(locale),
      copy: activeCatalog(locale),
      setLocale: (next) => {
        writeLocale(next);
        return { needsRestart: syncNativeDirection(next) };
      },
    };
  }
  return ctx;
}

export function useCopy(): CopyCatalog {
  return useLocale().copy;
}
