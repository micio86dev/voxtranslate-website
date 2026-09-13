/**
 * Site constants.
 *
 * Every origin here is build-time overridable and defaults to PRODUCTION, never to
 * localhost: the site builds statically on the host, so a missing variable must degrade
 * to the right public URL rather than bake a dead one into the shipped HTML.
 */
import { describe, expect, it } from 'vitest';
import {
  API_BASE,
  APP_URL,
  CHROME_WEBSTORE_URL,
  CONTACT_EMAIL,
  DASHBOARD_URL,
  FB_PIXEL_ID,
  GA_ID,
  GOOGLE_ADS_ID,
  LEGAL_URLS,
  PRO_TIER_ENABLED,
  SITE_ORIGIN,
  SOCIAL,
  type SocialNetwork,
} from './site';

const ORIGINS = { APP_URL, DASHBOARD_URL, API_BASE, SITE_ORIGIN, CHROME_WEBSTORE_URL };

describe('origins', () => {
  it('defaults to production HTTPS, never to localhost', () => {
    for (const [name, url] of Object.entries(ORIGINS)) {
      expect(url, name).toMatch(/^https:\/\//);
      expect(url, name).not.toContain('localhost');
    }
  });

  it('never ends in a slash, so callers can always append /path', () => {
    for (const [name, url] of Object.entries(ORIGINS)) {
      expect(url.endsWith('/'), name).toBe(false);
    }
  });

  it('parses as a real URL', () => {
    for (const url of Object.values(ORIGINS)) {
      expect(() => new URL(url)).not.toThrow();
    }
  });

  it('points the marketing site at the apex, not the pre-migration host', () => {
    expect(new URL(SITE_ORIGIN).hostname).toBe('voxtranslate.app');
  });

  it('keeps app, dashboard and API on distinct hosts', () => {
    const hosts = [APP_URL, DASHBOARD_URL, API_BASE].map((u) => new URL(u).hostname);
    expect(new Set(hosts).size).toBe(3);
  });
});

describe('LEGAL_URLS', () => {
  it('points every legal page at the app domain', () => {
    for (const url of Object.values(LEGAL_URLS)) {
      expect(url.startsWith(APP_URL)).toBe(true);
    }
  });

  it('covers privacy, terms and acceptable use', () => {
    expect(Object.keys(LEGAL_URLS).sort()).toEqual(['acceptableUse', 'privacy', 'terms']);
  });
});

describe('CONTACT_EMAIL', () => {
  it('is a usable sales address with no stray whitespace', () => {
    expect(CONTACT_EMAIL).toMatch(/^\S+@\S+\.\S+$/);
    expect(CONTACT_EMAIL.trim()).toBe(CONTACT_EMAIL);
  });
});

describe('PRO_TIER_ENABLED', () => {
  it('is a boolean, and off unless the build was told otherwise', () => {
    // The tier is withdrawn on price/quality, not deleted: bringing it back is a
    // flag flip on both this side and the server's PRO_TIER_ENABLED.
    expect(typeof PRO_TIER_ENABLED).toBe('boolean');
    expect(PRO_TIER_ENABLED).toBe(false);
  });
});

describe('analytics ids', () => {
  it('ships a Meta pixel id by default, since an unset repo variable arrives empty', () => {
    expect(FB_PIXEL_ID).toMatch(/^\d+$/);
  });

  it('never falls back to one of the two ids that were proven wrong', () => {
    // 362182456310675 had its traffic refused; 1829395151799504 is an APP id,
    // not a pixel, and an app data source has no domain permissions.
    expect(FB_PIXEL_ID).not.toBe('362182456310675');
    expect(FB_PIXEL_ID).not.toBe('1829395151799504');
  });

  it('leaves the Google tags empty unless the build sets them, so gtag never loads', () => {
    expect(typeof GA_ID).toBe('string');
    expect(typeof GOOGLE_ADS_ID).toBe('string');
    if (GA_ID) expect(GA_ID).toMatch(/^G-/);
    if (GOOGLE_ADS_ID) expect(GOOGLE_ADS_ID).toMatch(/^AW-/);
  });
});

describe('SOCIAL', () => {
  it('lists only absolute HTTPS profile URLs', () => {
    for (const [network, url] of Object.entries(SOCIAL)) {
      expect(url, network).toMatch(/^https:\/\//);
      expect(() => new URL(url)).not.toThrow();
    }
  });

  it('has no duplicate destinations', () => {
    const urls = Object.values(SOCIAL);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('uses keys that can address both an i18n label and a brand glyph', () => {
    // A footer link with no accessible name is an unlabelled icon — the single
    // most common footer accessibility bug.
    for (const network of Object.keys(SOCIAL) as SocialNetwork[]) {
      expect(network).toMatch(/^[a-z]+$/);
    }
  });
});

describe('CHROME_WEBSTORE_URL', () => {
  it('points at the public Web Store listing', () => {
    expect(new URL(CHROME_WEBSTORE_URL).hostname).toBe('chromewebstore.google.com');
    expect(CHROME_WEBSTORE_URL).toContain('/detail/');
  });
});
