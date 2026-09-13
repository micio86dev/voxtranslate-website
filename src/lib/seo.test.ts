import { describe, expect, it } from 'vitest';
import {
  absoluteUrl,
  blogJsonLd,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  browserExtensionJsonLd,
  buildAlternates,
  faqPageJsonLd,
  ogLocale,
  softwareAppJsonLd,
  websiteJsonLd,
  type PostLike,
} from './seo';
import { LOCALES } from './i18n';

const SITE = 'https://voxtranslate.app';

const POST: PostLike = {
  title: 'Real-time translation, measured',
  slug: 'real-time-translation-measured',
  excerpt: 'What the numbers actually say.',
  author: 'Ada Lovelace',
  published_at: '2026-08-01T09:00:00.000Z',
};

describe('absoluteUrl', () => {
  it('joins the origin and a root-relative path', () => {
    expect(absoluteUrl(SITE, '/pricing/')).toBe('https://voxtranslate.app/pricing/');
  });

  it('accepts a URL object as well as a string', () => {
    expect(absoluteUrl(new URL(SITE), '/pricing/')).toBe('https://voxtranslate.app/pricing/');
  });

  it('adds the leading slash a caller forgot', () => {
    expect(absoluteUrl(SITE, 'pricing/')).toBe('https://voxtranslate.app/pricing/');
  });

  it('never doubles the slash between origin and path', () => {
    expect(absoluteUrl('https://voxtranslate.app/', '/pricing/')).toBe(
      'https://voxtranslate.app/pricing/',
    );
    expect(absoluteUrl('https://voxtranslate.app///', '/x')).toBe('https://voxtranslate.app/x');
  });

  it('falls back to the apex, not to the pre-migration host', () => {
    // website.voxtranslate.app now 301s here; defaulting to it would bake a
    // redirect into a canonical emitted before Astro.site resolves.
    expect(absoluteUrl(undefined, '/')).toBe('https://voxtranslate.app/');
  });
});

describe('buildAlternates', () => {
  it('emits one alternate per locale plus x-default', () => {
    const alts = buildAlternates(SITE, 'blog');
    expect(alts).toHaveLength(LOCALES.length + 1);
    expect(alts.map((a) => a.hreflang)).toEqual([...LOCALES, 'x-default']);
  });

  it('points x-default at the English page', () => {
    const alts = buildAlternates(SITE, 'blog');
    const xDefault = alts.find((a) => a.hreflang === 'x-default')!;
    const english = alts.find((a) => a.hreflang === 'en')!;
    expect(xDefault.href).toBe(english.href);
  });

  it('emits absolute URLs — a relative hreflang is ignored by crawlers', () => {
    for (const alt of buildAlternates(SITE, 'blog/my-post')) {
      expect(alt.href.startsWith('https://')).toBe(true);
      expect(alt.href).toContain('/blog/my-post/');
    }
  });

  it('handles the home page, where there is no path below the locale', () => {
    const alts = buildAlternates(SITE, '');
    expect(alts.find((a) => a.hreflang === 'it')!.href).toBe('https://voxtranslate.app/it/');
  });
});

describe('ogLocale', () => {
  it('maps a locale to its OpenGraph code', () => {
    expect(ogLocale('it')).toBe('it_IT');
    expect(ogLocale('en')).toBe('en_US');
  });
});

describe('websiteJsonLd', () => {
  it('is a valid WebSite node pointing at the locale home', () => {
    const ld = websiteJsonLd(SITE, 'it');
    expect(ld['@context']).toBe('https://schema.org');
    expect(ld['@type']).toBe('WebSite');
    expect(ld.url).toBe('https://voxtranslate.app/it/');
    expect(ld.inLanguage).toBe('it');
  });

  it('declares a search action with the required query-input', () => {
    const ld = websiteJsonLd(SITE, 'en');
    expect(ld.potentialAction.target).toContain('?q={search_term_string}');
    expect(ld.potentialAction['query-input']).toBe('required name=search_term_string');
  });
});

describe('softwareAppJsonLd', () => {
  it('describes the web app, priced free to start', () => {
    const ld = softwareAppJsonLd(SITE);
    expect(ld['@type']).toBe('SoftwareApplication');
    expect(ld.operatingSystem).toBe('Web');
    expect(ld.url).toBe('https://voxtranslate.app/');
    expect(ld.offers.price).toBe('0');
    expect(ld.offers.priceCurrency).toBe('USD');
  });

  it('lists features rather than leaving the node bare', () => {
    expect(softwareAppJsonLd(SITE).featureList.length).toBeGreaterThan(0);
  });
});

describe('browserExtensionJsonLd', () => {
  const opts = {
    url: '/chrome-extension/',
    description: 'Translate any tab.',
    installUrl: 'https://chromewebstore.google.com/detail/voxtranslate/abc',
    featureList: ['Live subtitles', 'Translated speech'],
  };

  it('is a browser application, not a second copy of the web app', () => {
    const ld = browserExtensionJsonLd(SITE, opts);
    expect(ld.applicationCategory).toBe('BrowserApplication');
    expect(ld.operatingSystem).toBe('Chrome');
    expect(ld.name).not.toBe(softwareAppJsonLd(SITE).name);
  });

  it('keeps the install URL pointing outside the site, at the store', () => {
    expect(browserExtensionJsonLd(SITE, opts).installUrl).toBe(opts.installUrl);
    expect(browserExtensionJsonLd(SITE, opts).url).toBe(
      'https://voxtranslate.app/chrome-extension/',
    );
  });

  it('carries exactly the features the caller passed, so schema matches visible copy', () => {
    expect(browserExtensionJsonLd(SITE, opts).featureList).toEqual(opts.featureList);
    expect(browserExtensionJsonLd(SITE, opts).description).toBe(opts.description);
  });
});

describe('breadcrumbJsonLd', () => {
  it('numbers positions from one, contiguously', () => {
    const ld = breadcrumbJsonLd(SITE, [
      { name: 'Home', path: '/' },
      { name: 'Live translation', path: '/live-translation/' },
      { name: 'English to German', path: '/live-translation/english-to-german/' },
    ]);
    expect(ld.itemListElement.map((i) => i.position)).toEqual([1, 2, 3]);
  });

  it('makes every crumb an absolute URL', () => {
    const ld = breadcrumbJsonLd(SITE, [{ name: 'Home', path: '/' }]);
    expect(ld.itemListElement[0]!.item).toBe('https://voxtranslate.app/');
  });

  it('produces an empty list rather than throwing when given none', () => {
    expect(breadcrumbJsonLd(SITE, []).itemListElement).toEqual([]);
  });
});

describe('faqPageJsonLd', () => {
  it('wraps each entry as a Question with an accepted Answer', () => {
    const ld = faqPageJsonLd([{ q: 'How fast?', a: 'Under a second.' }]);
    expect(ld['@type']).toBe('FAQPage');
    expect(ld.mainEntity[0]).toEqual({
      '@type': 'Question',
      name: 'How fast?',
      acceptedAnswer: { '@type': 'Answer', text: 'Under a second.' },
    });
  });

  it('leaves the caller to decide not to emit an empty FAQPage', () => {
    // An empty FAQPage is a structured-data error; the guard is at the call site.
    expect(faqPageJsonLd([]).mainEntity).toEqual([]);
  });
});

describe('blogJsonLd', () => {
  it('lists each post as a BlogPosting under the locale blog URL', () => {
    const ld = blogJsonLd(SITE, 'it', [POST]);
    expect(ld.url).toBe('https://voxtranslate.app/it/blog/');
    expect(ld.blogPost[0]!.url).toBe(
      'https://voxtranslate.app/it/blog/real-time-translation-measured/',
    );
    expect(ld.blogPost[0]!.headline).toBe(POST.title);
    expect(ld.blogPost[0]!.author).toEqual({ '@type': 'Person', name: POST.author });
  });

  it('handles a blog with no posts yet', () => {
    expect(blogJsonLd(SITE, 'en', []).blogPost).toEqual([]);
  });
});

describe('blogPostingJsonLd', () => {
  it('points mainEntityOfPage at the canonical post URL', () => {
    const ld = blogPostingJsonLd(SITE, 'en', POST);
    const url = 'https://voxtranslate.app/en/blog/real-time-translation-measured/';
    expect(ld.url).toBe(url);
    expect(ld.mainEntityOfPage['@id']).toBe(url);
  });

  it('falls back to the publish date when the post was never updated', () => {
    expect(blogPostingJsonLd(SITE, 'en', POST).dateModified).toBe(POST.published_at);
  });

  it('uses the update date when there is one', () => {
    const ld = blogPostingJsonLd(SITE, 'en', { ...POST, updated: '2026-09-01T00:00:00.000Z' });
    expect(ld.dateModified).toBe('2026-09-01T00:00:00.000Z');
  });

  it('omits the image key entirely rather than emitting an empty one', () => {
    expect('image' in blogPostingJsonLd(SITE, 'en', POST)).toBe(false);
    expect(blogPostingJsonLd(SITE, 'en', { ...POST, coverUrl: 'https://cdn/x.png' })).toMatchObject(
      { image: 'https://cdn/x.png' },
    );
  });

  it('carries an absolute publisher logo', () => {
    expect(blogPostingJsonLd(SITE, 'en', POST).publisher.logo.url).toBe(
      'https://voxtranslate.app/icon.png',
    );
  });
});
