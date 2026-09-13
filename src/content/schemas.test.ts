/**
 * The publication thresholds, as tests.
 *
 * Every `.min()` in the schemas is a rule from docs/seo/AGENTS.md, not a style
 * preference — a thin pair page is scaled content abuse, a comparison with no source
 * is a legal exposure, a platform page with no limitations is an advertisement. What
 * is asserted here is that each floor actually refuses what it exists to refuse.
 */
import { describe, expect, it } from 'vitest';
import {
  comparisonSchema,
  guideSchema,
  pairSchema,
  platformSchema,
  publishedAtSchema,
  tierSchema,
} from './schemas';

const text = (n: number) => 'x'.repeat(n);

function validPair() {
  return {
    source: 'english',
    target: 'german',
    sourceCode: 'en',
    targetCode: 'de',
    measurementRef: 'english-to-german.json',
    linguisticNote: text(300),
    corridorContext: text(200),
    useCases: Array.from({ length: 3 }, (_, i) => ({ title: `Case ${i}`, body: text(150) })),
    glossary: Array.from({ length: 15 }, (_, i) => ({ term: `t${i}`, translation: `u${i}` })),
    faq: Array.from({ length: 5 }, (_, i) => ({ q: `Q${i}?`, a: text(80) })),
    relatedPairs: ['a', 'b', 'c', 'd'],
    relatedGuides: ['g1', 'g2'],
    tier: 1 as const,
    publishedAt: '2026-08-01T00:00:00.000Z',
  };
}

function validComparison() {
  return {
    kind: 'alternative' as const,
    competitors: ['Interprefy'],
    verifiedAt: '2026-08-01T00:00:00.000Z',
    primarySources: ['https://interprefy.com/pricing'],
    whenNotToChooseUs: text(200),
    publishedAt: null,
  };
}

function validGuide() {
  return {
    title: 'How to translate a webinar',
    cluster: 'events' as const,
    shortAnswer: text(120),
    publishedAt: null,
  };
}

function validPlatform() {
  return {
    name: 'Google Meet Web',
    surface: 'meeting' as const,
    shortAnswer: text(120),
    howItWorks: text(200),
    limitations: text(150),
    relatedGuides: ['g1', 'g2'],
    publishedAt: null,
  };
}

describe('tierSchema', () => {
  it('accepts the three rollout tiers', () => {
    for (const tier of [1, 2, 3]) expect(tierSchema.safeParse(tier).success).toBe(true);
  });

  it('rejects anything else, including a stringified tier', () => {
    expect(tierSchema.safeParse(4).success).toBe(false);
    expect(tierSchema.safeParse(0).success).toBe(false);
    expect(tierSchema.safeParse('1').success).toBe(false);
  });
});

describe('publishedAtSchema', () => {
  it('accepts an ISO datetime', () => {
    expect(publishedAtSchema.safeParse('2026-08-01T00:00:00.000Z').success).toBe(true);
  });

  it('accepts null, which is how a page is committed but held back', () => {
    expect(publishedAtSchema.safeParse(null).success).toBe(true);
  });

  it('rejects a bare date, which would parse as a different instant per timezone', () => {
    expect(publishedAtSchema.safeParse('2026-08-01').success).toBe(false);
  });

  it('rejects undefined — the decision has to be written down', () => {
    expect(publishedAtSchema.safeParse(undefined).success).toBe(false);
  });
});

describe('pairSchema', () => {
  it('accepts a page that meets every threshold', () => {
    expect(pairSchema.safeParse(validPair()).success).toBe(true);
  });

  it('refuses a thin linguistic note', () => {
    expect(pairSchema.safeParse({ ...validPair(), linguisticNote: text(299) }).success).toBe(false);
  });

  it('refuses a thin corridor context', () => {
    expect(pairSchema.safeParse({ ...validPair(), corridorContext: text(199) }).success).toBe(
      false,
    );
  });

  it('refuses fewer than three use cases, and a thin body inside one', () => {
    const pair = validPair();
    expect(pairSchema.safeParse({ ...pair, useCases: pair.useCases.slice(0, 2) }).success).toBe(
      false,
    );
    expect(
      pairSchema.safeParse({
        ...pair,
        useCases: [{ title: 'x', body: text(149) }, ...pair.useCases.slice(1)],
      }).success,
    ).toBe(false);
  });

  it('refuses a glossary short enough to be a dictionary dump', () => {
    const pair = validPair();
    expect(pairSchema.safeParse({ ...pair, glossary: pair.glossary.slice(0, 14) }).success).toBe(
      false,
    );
  });

  it('accepts an optional glossary note without requiring one', () => {
    const pair = validPair();
    const withNote = pair.glossary.map((g) => ({ ...g, note: 'context' }));
    expect(pairSchema.safeParse({ ...pair, glossary: withNote }).success).toBe(true);
  });

  it('refuses fewer than five FAQ entries, or an answer too short to be one', () => {
    const pair = validPair();
    expect(pairSchema.safeParse({ ...pair, faq: pair.faq.slice(0, 4) }).success).toBe(false);
    expect(
      pairSchema.safeParse({ ...pair, faq: [{ q: 'Q?', a: text(79) }, ...pair.faq.slice(1)] })
        .success,
    ).toBe(false);
  });

  it('refuses both an orphan and a link farm', () => {
    // 4-6 siblings distributes crawl budget without looking automated.
    const pair = validPair();
    expect(pairSchema.safeParse({ ...pair, relatedPairs: ['a', 'b', 'c'] }).success).toBe(false);
    expect(
      pairSchema.safeParse({ ...pair, relatedPairs: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }).success,
    ).toBe(false);
    expect(pairSchema.safeParse({ ...pair, relatedGuides: ['g1'] }).success).toBe(false);
  });

  it('requires a measurement reference — product data is never hand-written', () => {
    expect(pairSchema.safeParse({ ...validPair(), measurementRef: '' }).success).toBe(false);
  });

  it('bounds the language codes', () => {
    expect(pairSchema.safeParse({ ...validPair(), sourceCode: 'e' }).success).toBe(false);
    expect(pairSchema.safeParse({ ...validPair(), targetCode: text(9) }).success).toBe(false);
  });
});

describe('comparisonSchema', () => {
  it('accepts a sourced, honest comparison', () => {
    expect(comparisonSchema.safeParse(validComparison()).success).toBe(true);
  });

  it('accepts each of the three kinds', () => {
    for (const kind of ['alternative', 'versus', 'pricing'] as const) {
      expect(comparisonSchema.safeParse({ ...validComparison(), kind }).success).toBe(true);
    }
    expect(comparisonSchema.safeParse({ ...validComparison(), kind: 'review' }).success).toBe(
      false,
    );
  });

  it('refuses a claim about a competitor with no primary source', () => {
    expect(comparisonSchema.safeParse({ ...validComparison(), primarySources: [] }).success).toBe(
      false,
    );
  });

  it('requires the source to be a URL someone can open', () => {
    expect(
      comparisonSchema.safeParse({ ...validComparison(), primarySources: ['see their site'] })
        .success,
    ).toBe(false);
  });

  it('requires a date someone actually checked the claims', () => {
    expect(
      comparisonSchema.safeParse({ ...validComparison(), verifiedAt: '2026-08-01' }).success,
    ).toBe(false);
  });

  it('refuses a comparison where the author always wins', () => {
    expect(
      comparisonSchema.safeParse({ ...validComparison(), whenNotToChooseUs: text(199) }).success,
    ).toBe(false);
  });

  it('requires at least one competitor to compare against', () => {
    expect(comparisonSchema.safeParse({ ...validComparison(), competitors: [] }).success).toBe(
      false,
    );
  });
});

describe('guideSchema', () => {
  it('accepts a guide in each cluster', () => {
    for (const cluster of ['events', 'teams', 'sales', 'platform'] as const) {
      expect(guideSchema.safeParse({ ...validGuide(), cluster }).success).toBe(true);
    }
  });

  it('rejects a cluster outside the four', () => {
    expect(guideSchema.safeParse({ ...validGuide(), cluster: 'misc' }).success).toBe(false);
  });

  it('caps the short answer rather than flooring it — past ~300 chars it stops being liftable', () => {
    expect(guideSchema.safeParse({ ...validGuide(), shortAnswer: text(300) }).success).toBe(true);
    expect(guideSchema.safeParse({ ...validGuide(), shortAnswer: text(301) }).success).toBe(false);
    expect(guideSchema.safeParse({ ...validGuide(), shortAnswer: '' }).success).toBe(false);
  });

  it('leaves relatedPairs optional', () => {
    expect(guideSchema.safeParse(validGuide()).success).toBe(true);
    expect(guideSchema.safeParse({ ...validGuide(), relatedPairs: ['a'] }).success).toBe(true);
  });
});

describe('platformSchema', () => {
  it('accepts a page that answers the integration question', () => {
    expect(platformSchema.safeParse(validPlatform()).success).toBe(true);
  });

  it('takes the platform as a user names it', () => {
    expect(platformSchema.safeParse({ ...validPlatform(), name: '' }).success).toBe(false);
  });

  it('accepts each surface kind and rejects an invented one', () => {
    for (const surface of ['meeting', 'video', 'stream', 'learning'] as const) {
      expect(platformSchema.safeParse({ ...validPlatform(), surface }).success).toBe(true);
    }
    expect(platformSchema.safeParse({ ...validPlatform(), surface: 'podcast' }).success).toBe(
      false,
    );
  });

  it('refuses generic prose in place of how it works on THIS surface', () => {
    expect(platformSchema.safeParse({ ...validPlatform(), howItWorks: text(199) }).success).toBe(
      false,
    );
  });

  it('refuses a page that lists only what works', () => {
    // On Google Meet the extension reaches the web client and not the desktop app;
    // glossing over that generates refunds rather than installs.
    expect(platformSchema.safeParse({ ...validPlatform(), limitations: text(149) }).success).toBe(
      false,
    );
  });

  it('refuses an orphan', () => {
    expect(platformSchema.safeParse({ ...validPlatform(), relatedGuides: ['g1'] }).success).toBe(
      false,
    );
  });
});
