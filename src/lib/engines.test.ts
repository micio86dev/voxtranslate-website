import { describe, expect, it } from 'vitest';
import {
  CATALOGUE_DATE,
  ENGINES,
  FREE_CREDITS,
  formatCallCost,
  formatRate,
  freeMinutes,
  PHONE_PRICES,
} from './engines';

describe('the committed catalogue', () => {
  it('ships at least one engine, so the pricing page is never empty', () => {
    expect(ENGINES.length).toBeGreaterThan(0);
  });

  it('records when it was refreshed, so the page can be honest about its age', () => {
    expect(Number.isNaN(Date.parse(CATALOGUE_DATE))).toBe(false);
  });

  it('gives every engine an id, a tier and a positive rate', () => {
    for (const engine of ENGINES) {
      expect(engine.id).toBeTruthy();
      expect(['standard', 'enhanced', 'premium']).toContain(engine.tier);
      expect(engine.rate_per_minute).toBeGreaterThan(0);
      expect(engine.display_name).toBeTruthy();
    }
  });

  it('has unique ids', () => {
    expect(new Set(ENGINES.map((e) => e.id)).size).toBe(ENGINES.length);
  });

  it('lists the cheapest tier first, which is the order both pages render', () => {
    const rates = ENGINES.map((e) => e.rate_per_minute);
    expect([...rates].sort((a, b) => a - b)).toEqual(rates);
  });

  it('declares the capability flags the copy branches on', () => {
    for (const engine of ENGINES) {
      expect(typeof engine.capabilities.translated_audio).toBe('boolean');
      expect(typeof engine.capabilities.cost_scales_per_language).toBe('boolean');
      expect(typeof engine.capabilities.client_direct).toBe('boolean');
      expect(engine.capabilities.max_room_size).toBeGreaterThan(0);
    }
  });

  it('lists languages in and out for every engine', () => {
    for (const engine of ENGINES) {
      expect(engine.input_languages.length).toBeGreaterThan(0);
      expect(engine.output_languages.length).toBeGreaterThan(0);
    }
  });
});

describe('formatRate', () => {
  it('keeps four decimals, so the cheapest tier is not rendered as $0.00', () => {
    expect(formatRate(0.0045)).toBe('$0.0045');
  });

  it('rounds a float that arrived with representation noise', () => {
    expect(formatRate(0.06659999999999999)).toBe('$0.0666');
  });

  it('never publishes less than what is charged', () => {
    expect(formatRate(0.10175)).toBe('$0.1018');
    expect(formatRate(0.00275)).toBe('$0.0028');
    expect(formatRate(0.06845)).toBe('$0.0685');
  });

  it('pads a whole number to four decimals', () => {
    expect(formatRate(1)).toBe('$1.0000');
  });

  it('renders every shipped rate as a readable price', () => {
    for (const engine of ENGINES) {
      expect(formatRate(engine.rate_per_minute)).toMatch(/^\$\d+\.\d{4}$/);
      expect(formatRate(engine.rate_per_minute)).not.toBe('$0.0000');
    }
  });
});

describe('formatCallCost', () => {
  it('charges per minute for a single target language', () => {
    expect(formatCallCost(0.045, 6)).toBe('$0.27');
  });

  it('multiplies by the number of target languages, because the tier does', () => {
    expect(formatCallCost(0.045, 6, 3)).toBe('$0.81');
  });

  it('defaults to one language', () => {
    expect(formatCallCost(0.1, 10)).toBe(formatCallCost(0.1, 10, 1));
  });

  it('renders a zero-length call as zero, not as nothing', () => {
    expect(formatCallCost(0.045, 0)).toBe('$0.00');
  });
});

describe('freeMinutes', () => {
  it('rounds down — a partial minute is not a minute you get', () => {
    expect(freeMinutes(0.3, 2)).toBe(6);
  });

  it('uses the shipped welcome credit by default', () => {
    expect(FREE_CREDITS).toBeGreaterThan(0);
    expect(freeMinutes(0.5)).toBe(Math.floor(FREE_CREDITS / 0.5));
  });

  it('gives the cheapest tier a meaningful amount of free time', () => {
    const cheapest = ENGINES[0]!;
    expect(freeMinutes(cheapest.rate_per_minute)).toBeGreaterThan(0);
  });
});

describe('PHONE_PRICES', () => {
  it('is absent or complete, and never lists a browser-only tier', () => {
    if (PHONE_PRICES === null) return;
    expect(PHONE_PRICES.tiers.length).toBeGreaterThan(0);
    for (const tier of PHONE_PRICES.tiers) {
      expect(tier.id).not.toBe('cartesia');
      expect(tier.translation_per_minute).toBeGreaterThan(0);
    }
    expect(PHONE_PRICES.line_per_minute).toBeGreaterThanOrEqual(0);
    expect(PHONE_PRICES.recording_per_minute).toBeGreaterThanOrEqual(0);
  });
});
