import { describe, expect, it } from 'vitest';
import {
  GUIDES_URL,
  LANGUAGES_URL,
  LATENCY_URL,
  LIVE_TRANSLATION_HUB,
  PERSONAS,
  PHONE_TRANSLATION_URL,
  PLATFORMS,
  alternativeUrl,
  brandPricingUrl,
  comparisonUrl,
  guideUrl,
  isPublished,
  pairSlug,
  pairUrl,
  personaBySlug,
  personaUrl,
  platformUrl,
  versusUrl,
} from './seo-routes';

describe('isPublished', () => {
  const now = new Date('2026-09-12T00:00:00.000Z');

  it('treats a past date as live', () => {
    expect(isPublished({ publishedAt: '2026-08-01T00:00:00.000Z' }, now)).toBe(true);
  });

  it('treats a null date as a draft, never as live', () => {
    expect(isPublished({ publishedAt: null }, now)).toBe(false);
  });

  it('holds a future date back', () => {
    expect(isPublished({ publishedAt: '2026-12-01T00:00:00.000Z' }, now)).toBe(false);
  });

  it('publishes exactly at the stated instant', () => {
    expect(isPublished({ publishedAt: now.toISOString() }, now)).toBe(true);
  });

  it('treats an empty string as a draft rather than epoch zero', () => {
    expect(isPublished({ publishedAt: '' }, now)).toBe(false);
  });
});

describe('pairSlug', () => {
  it('is directional — the reverse pair is a different page', () => {
    expect(pairSlug('english', 'german')).toBe('english-to-german');
    expect(pairSlug('german', 'english')).toBe('german-to-english');
  });

  it('lower-cases whatever it is handed', () => {
    expect(pairSlug('English', 'German')).toBe('english-to-german');
  });
});

describe('URL builders', () => {
  it('every page URL ends in a trailing slash, matching the site convention', () => {
    const urls = [
      pairUrl('english-to-german'),
      platformUrl('zoom-web'),
      alternativeUrl('interprefy'),
      versusUrl('voxtranslate-vs-interprefy'),
      brandPricingUrl('interprefy'),
      personaUrl('sales-teams'),
      guideUrl('how-to-translate-a-webinar'),
      LIVE_TRANSLATION_HUB,
      PHONE_TRANSLATION_URL,
      LATENCY_URL,
      LANGUAGES_URL,
      GUIDES_URL,
    ];
    for (const url of urls) {
      expect(url.startsWith('/')).toBe(true);
      expect(url.endsWith('/')).toBe(true);
    }
  });

  it('hangs pair and platform pages off the one hub', () => {
    expect(pairUrl('english-to-german')).toBe('/live-translation/english-to-german/');
    expect(platformUrl('zoom-web')).toBe('/live-translation/for-zoom-web/');
  });

  it('keeps the three comparison kinds under their own prefixes', () => {
    expect(alternativeUrl('interprefy')).toBe('/alternatives/interprefy/');
    expect(versusUrl('voxtranslate-vs-interprefy')).toBe('/compare/voxtranslate-vs-interprefy/');
    expect(brandPricingUrl('interprefy')).toBe('/pricing/interprefy-pricing/');
  });

  it('is not locale-prefixed — these routes are the searched phrase, in English', () => {
    expect(pairUrl('english-to-german')).not.toMatch(/^\/(en|it|es|de|fr)\//);
    expect(LATENCY_URL).not.toMatch(/^\/(en|it|es|de|fr)\//);
  });
});

describe('comparisonUrl', () => {
  it('routes each kind to its prefix', () => {
    expect(comparisonUrl('alternative', 'interprefy')).toBe('/alternatives/interprefy/');
    expect(comparisonUrl('versus', 'a-vs-b')).toBe('/compare/a-vs-b/');
  });

  it('uses the authored slug verbatim for pricing, which already carries the suffix', () => {
    // brandPricingUrl appends `-pricing`; the collection slug already has it.
    expect(comparisonUrl('pricing', 'interprefy-pricing')).toBe('/pricing/interprefy-pricing/');
  });
});

describe('the platform registry', () => {
  it('has unique slugs and a name for each', () => {
    expect(new Set(PLATFORMS.map((p) => p.slug)).size).toBe(PLATFORMS.length);
    for (const platform of PLATFORMS) expect(platform.name).toBeTruthy();
  });

  it('qualifies the meeting platforms as web clients', () => {
    // The extension listens to a browser tab, so `for-zoom` would promise the
    // desktop app on the strength of its URL alone.
    const meetings = PLATFORMS.filter((p) => /zoom|meet/.test(p.slug));
    expect(meetings.length).toBeGreaterThan(0);
    for (const platform of meetings) expect(platform.slug).toMatch(/-web$/);
  });

  it('uses URL-safe slugs', () => {
    for (const platform of PLATFORMS) expect(platform.slug).toMatch(/^[a-z0-9-]+$/);
  });
});

describe('the persona registry', () => {
  it('has unique, URL-safe slugs', () => {
    expect(new Set(PERSONAS.map((p) => p.slug)).size).toBe(PERSONAS.length);
    for (const persona of PERSONAS) expect(persona.slug).toMatch(/^[a-z0-9-]+$/);
  });

  it('carries an explicit publish decision for each, never an implicit one', () => {
    for (const persona of PERSONAS) {
      expect(persona.publishedAt === null || !Number.isNaN(Date.parse(persona.publishedAt))).toBe(
        true,
      );
    }
  });
});

describe('personaBySlug', () => {
  it('returns the entry for a known slug', () => {
    expect(personaBySlug(PERSONAS[0]!.slug)).toBe(PERSONAS[0]);
  });

  it('fails the build on a typo rather than rendering an untitled page', () => {
    expect(() => personaBySlug('sales-team')).toThrow(/unknown persona slug/);
  });
});
