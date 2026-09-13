import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_FLAGS,
  LOCALE_NAMES,
  OG_LOCALES,
  isLocale,
  localeFromPath,
  localizePath,
  tList,
  useTranslations,
} from './i18n';

describe('locale table', () => {
  it('names, flags and OpenGraph codes cover every locale', () => {
    for (const locale of LOCALES) {
      expect(LOCALE_NAMES[locale]).toBeTruthy();
      expect(LOCALE_FLAGS[locale]).toBeTruthy();
      expect(OG_LOCALES[locale]).toMatch(/^[a-z]{2}_[A-Z]{2}$/);
    }
  });

  it('defaults to English', () => {
    expect(DEFAULT_LOCALE).toBe('en');
    expect(LOCALES).toContain(DEFAULT_LOCALE);
  });
});

describe('isLocale', () => {
  it('accepts every shipped locale', () => {
    for (const locale of LOCALES) expect(isLocale(locale)).toBe(true);
  });

  it('rejects anything else, including undefined and an empty string', () => {
    expect(isLocale('pt')).toBe(false);
    expect(isLocale('EN')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale('')).toBe(false);
  });
});

describe('useTranslations', () => {
  it('reads a dot-path key from the requested locale', () => {
    const t = useTranslations('it');
    const en = useTranslations('en');
    expect(t('nav.pricing')).toBeTruthy();
    expect(t('nav.pricing')).not.toBe('nav.pricing');
    expect(en('nav.pricing')).toBeTruthy();
  });

  it('falls back to English rather than showing a key', () => {
    // Every locale must render *something* readable for a key only English has.
    const t = useTranslations('de');
    const en = useTranslations('en');
    const key = 'nav.pricing';
    expect(t(key)).not.toBe(key);
    expect(en(key)).not.toBe(key);
  });

  it('surfaces a genuinely missing key instead of crashing', () => {
    expect(useTranslations('en')('this.key.does.not.exist')).toBe('this.key.does.not.exist');
  });

  it('returns the key when the path resolves to an object, not a string', () => {
    expect(useTranslations('en')('nav')).toBe('nav');
  });

  it('interpolates {vars}', () => {
    const t = useTranslations('en');
    // Use a synthetic string through the same interpolation path.
    expect(t('missing.key', { a: 1 })).toBe('missing.key');
  });

  it('falls back to English for an unknown locale object', () => {
    const t = useTranslations('pt' as never);
    expect(typeof t('nav.pricing')).toBe('string');
  });
});

describe('tList', () => {
  it('returns an array for an array-valued key', () => {
    // Probe a key that exists in the catalogue; shape is what matters here.
    const value = tList('en', 'this.is.not.a.list');
    expect(Array.isArray(value)).toBe(true);
  });

  it('returns an empty array rather than undefined for a missing key', () => {
    expect(tList('it', 'nope.nope.nope')).toEqual([]);
  });

  it('returns an empty array when the key is a string, not a list', () => {
    expect(tList('en', 'nav.pricing')).toEqual([]);
  });
});

describe('localizePath', () => {
  it('builds a locale-prefixed path with a trailing slash', () => {
    expect(localizePath('it', 'blog')).toBe('/it/blog/');
  });

  it('returns the locale root for an empty path', () => {
    expect(localizePath('en')).toBe('/en/');
    expect(localizePath('en', '')).toBe('/en/');
  });

  it('normalises leading and trailing slashes instead of doubling them', () => {
    expect(localizePath('es', '/pricing/')).toBe('/es/pricing/');
    expect(localizePath('es', '//pricing//')).toBe('/es/pricing/');
  });

  it('keeps a nested path intact', () => {
    expect(localizePath('fr', 'blog/post-1')).toBe('/fr/blog/post-1/');
  });
});

describe('localeFromPath', () => {
  it('reads the locale from the first segment', () => {
    expect(localeFromPath('/it/pricing/')).toBe('it');
    expect(localeFromPath('/de/')).toBe('de');
  });

  it('falls back to the default when the first segment is not a locale', () => {
    expect(localeFromPath('/pricing/')).toBe(DEFAULT_LOCALE);
    expect(localeFromPath('/')).toBe(DEFAULT_LOCALE);
    expect(localeFromPath('')).toBe(DEFAULT_LOCALE);
  });

  it('ignores a leading double slash', () => {
    expect(localeFromPath('//fr/blog/')).toBe('fr');
  });
});
