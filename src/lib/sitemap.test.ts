import { describe, expect, it } from 'vitest';
import {
  BUILD_DATE,
  renderSitemapIndex,
  renderUrlset,
  xmlResponse,
  type SitemapEntry,
} from './sitemap';

describe('renderUrlset', () => {
  it('emits a well-formed urlset with the sitemap namespace', () => {
    const xml = renderUrlset([{ loc: 'https://voxtranslate.app/en/' }]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('<loc>https://voxtranslate.app/en/</loc>');
    expect(xml.trimEnd().endsWith('</urlset>')).toBe(true);
  });

  it('omits optional fields rather than emitting empty ones', () => {
    const xml = renderUrlset([{ loc: 'https://voxtranslate.app/en/' }]);
    expect(xml).not.toContain('<lastmod>');
    expect(xml).not.toContain('<priority>');
  });

  it('renders lastmod and a one-decimal priority when given', () => {
    const xml = renderUrlset([
      { loc: 'https://voxtranslate.app/en/', lastmod: '2026-09-01T00:00:00.000Z', priority: 1 },
    ]);
    expect(xml).toContain('<lastmod>2026-09-01T00:00:00.000Z</lastmod>');
    expect(xml).toContain('<priority>1.0</priority>');
  });

  it('declares the xhtml namespace only when there are alternates', () => {
    const without = renderUrlset([{ loc: 'https://voxtranslate.app/en/' }]);
    const with_ = renderUrlset([
      {
        loc: 'https://voxtranslate.app/en/',
        alternates: [{ hreflang: 'it', href: 'https://voxtranslate.app/it/' }],
      },
    ]);
    expect(without).not.toContain('xmlns:xhtml');
    expect(with_).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(with_).toContain(
      '<xhtml:link rel="alternate" hreflang="it" href="https://voxtranslate.app/it/"/>',
    );
  });

  it('treats an empty alternates array as no alternates', () => {
    expect(renderUrlset([{ loc: 'https://x/', alternates: [] }])).not.toContain('xmlns:xhtml');
  });

  it('escapes an ampersand, which a URL may legitimately carry', () => {
    const xml = renderUrlset([{ loc: 'https://voxtranslate.app/s?a=1&b=2' }]);
    expect(xml).toContain('<loc>https://voxtranslate.app/s?a=1&amp;b=2</loc>');
    expect(xml).not.toContain('a=1&b=2');
  });

  it('escapes the other XML metacharacters too', () => {
    const xml = renderUrlset([{ loc: `https://x/<>"'` }]);
    expect(xml).toContain('&lt;&gt;&quot;&apos;');
  });

  it('renders every entry given, in order', () => {
    const entries: SitemapEntry[] = [
      { loc: 'https://x/a/' },
      { loc: 'https://x/b/' },
      { loc: 'https://x/c/' },
    ];
    const xml = renderUrlset(entries);
    expect(xml.match(/<url>/g)).toHaveLength(3);
    expect(xml.indexOf('/a/')).toBeLessThan(xml.indexOf('/b/'));
  });

  it('renders a valid, empty document rather than throwing on no entries', () => {
    const xml = renderUrlset([]);
    expect(xml).toContain('<urlset');
    expect(xml).not.toContain('<url>');
  });
});

describe('renderSitemapIndex', () => {
  it('lists each segmented sitemap so Search Console reports them separately', () => {
    // A flat sitemap answers "how many URLs are indexed" and nothing else.
    const xml = renderSitemapIndex([
      { loc: 'https://voxtranslate.app/sitemap-pages.xml' },
      { loc: 'https://voxtranslate.app/sitemap-guides.xml', lastmod: '2026-09-01T00:00:00.000Z' },
    ]);
    expect(xml).toContain('<sitemapindex');
    expect(xml.match(/<sitemap>/g)).toHaveLength(2);
    expect(xml).toContain('<loc>https://voxtranslate.app/sitemap-pages.xml</loc>');
    expect(xml).toContain('<lastmod>2026-09-01T00:00:00.000Z</lastmod>');
  });

  it('omits lastmod for a sitemap that has none', () => {
    const xml = renderSitemapIndex([{ loc: 'https://voxtranslate.app/sitemap-pages.xml' }]);
    expect(xml).not.toContain('<lastmod>');
  });

  it('escapes the location', () => {
    expect(renderSitemapIndex([{ loc: 'https://x/s.xml?a=1&b=2' }])).toContain('&amp;');
  });

  it('renders an empty index rather than throwing', () => {
    expect(renderSitemapIndex([])).toContain('<sitemapindex');
  });
});

describe('xmlResponse', () => {
  it('serves XML with an explicit charset', () => {
    const response = xmlResponse('<x/>');
    expect(response.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
  });

  it('passes the body through unchanged', async () => {
    await expect(xmlResponse('<x/>').text()).resolves.toBe('<x/>');
  });

  it('answers 200 by default', () => {
    expect(xmlResponse('<x/>').status).toBe(200);
  });
});

describe('BUILD_DATE', () => {
  it('is an ISO timestamp, usable as an honest lastmod for undated pages', () => {
    expect(Number.isNaN(Date.parse(BUILD_DATE))).toBe(false);
    expect(BUILD_DATE).toBe(new Date(BUILD_DATE).toISOString());
  });
});
