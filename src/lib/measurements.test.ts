/**
 * The build-time freshness gate for measured product data (AGENTS.md R2).
 *
 * `node:fs` is mocked rather than written to: the real
 * `src/data/measurements/` directory is what a production build reads, and a test
 * that creates files there could leave invented latency figures behind on a crash.
 * The whole point of this module is that those numbers are real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:fs', () => ({
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
  readdirSync: vi.fn(),
}));

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import {
  MAX_MEASUREMENT_AGE_DAYS,
  listMeasurements,
  loadMeasurement,
  measurementAgeDays,
  measurementSchema,
} from './measurements';

const NOW = new Date('2026-09-12T00:00:00.000Z');

function validMeasurement(overrides: Record<string, unknown> = {}) {
  return {
    pair: 'english-to-german',
    measuredAt: '2026-08-01T00:00:00.000Z',
    engineVersions: { standard: 'qwen3.5-livetranslate-flash-realtime' },
    hardware: 'MacBook Pro M3, 100 Mbit fibre',
    corpusVersion: 'corpus-2026-07',
    latency: {
      standard: { ttfaP50Ms: 820, ttfaP95Ms: 1400, completionP50Ms: 2100, sampleSize: 40 },
    },
    qualityTier: 'A',
    glossary: [{ term: 'Abnahme', translation: 'acceptance' }],
    notes: [],
    ...overrides,
  };
}

const fs = {
  exists: vi.mocked(existsSync),
  read: vi.mocked(readFileSync),
  readdir: vi.mocked(readdirSync),
};

beforeEach(() => {
  fs.exists.mockReset();
  fs.read.mockReset();
  fs.readdir.mockReset();
});

afterEach(() => vi.restoreAllMocks());

describe('measurementAgeDays', () => {
  it('measures whole days between the two instants', () => {
    expect(measurementAgeDays('2026-09-02T00:00:00.000Z', NOW)).toBe(10);
  });

  it('is zero for something measured right now', () => {
    expect(measurementAgeDays(NOW.toISOString(), NOW)).toBe(0);
  });

  it('goes negative for a future timestamp rather than clamping', () => {
    expect(measurementAgeDays('2026-09-13T00:00:00.000Z', NOW)).toBe(-1);
  });
});

describe('measurementSchema', () => {
  it('accepts what the harness is contracted to produce', () => {
    expect(measurementSchema.safeParse(validMeasurement()).success).toBe(true);
  });

  it('defaults notes to an empty array rather than requiring the key', () => {
    const withoutNotes: Record<string, unknown> = validMeasurement();
    delete withoutNotes['notes'];
    const parsed = measurementSchema.safeParse(withoutNotes);
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.notes).toEqual([]);
  });

  it('requires at least one engine tier to have been measured', () => {
    expect(measurementSchema.safeParse(validMeasurement({ latency: {} })).success).toBe(false);
  });

  it('requires both p50 and p95 — an average hides the tail nobody else notices', () => {
    const latency = { standard: { ttfaP50Ms: 800, completionP50Ms: 2000, sampleSize: 10 } };
    expect(measurementSchema.safeParse(validMeasurement({ latency })).success).toBe(false);
  });

  it('refuses a negative latency or an empty sample', () => {
    const negative = {
      standard: { ttfaP50Ms: -1, ttfaP95Ms: 1, completionP50Ms: 1, sampleSize: 1 },
    };
    const empty = { standard: { ttfaP50Ms: 1, ttfaP95Ms: 1, completionP50Ms: 1, sampleSize: 0 } };
    expect(measurementSchema.safeParse(validMeasurement({ latency: negative })).success).toBe(
      false,
    );
    expect(measurementSchema.safeParse(validMeasurement({ latency: empty })).success).toBe(false);
  });

  it('accepts only the three quality tiers, which are assigned by a rule in code', () => {
    for (const qualityTier of ['A', 'B', 'C']) {
      expect(measurementSchema.safeParse(validMeasurement({ qualityTier })).success).toBe(true);
    }
    expect(measurementSchema.safeParse(validMeasurement({ qualityTier: 'S' })).success).toBe(false);
  });

  it('requires at least one glossary entry', () => {
    expect(measurementSchema.safeParse(validMeasurement({ glossary: [] })).success).toBe(false);
  });

  it('requires a full ISO timestamp, not a bare date', () => {
    expect(
      measurementSchema.safeParse(validMeasurement({ measuredAt: '2026-08-01' })).success,
    ).toBe(false);
  });

  it('requires the hardware and corpus the run was made on', () => {
    expect(measurementSchema.safeParse(validMeasurement({ hardware: '' })).success).toBe(false);
    expect(measurementSchema.safeParse(validMeasurement({ corpusVersion: '' })).success).toBe(
      false,
    );
  });
});

describe('loadMeasurement', () => {
  it('reads and validates a fresh file', () => {
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue(JSON.stringify(validMeasurement()));

    expect(loadMeasurement('english-to-german', NOW).pair).toBe('english-to-german');
  });

  it('accepts a ref with or without the extension', () => {
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue(JSON.stringify(validMeasurement()));

    expect(loadMeasurement('english-to-german.json', NOW).pair).toBe('english-to-german');
    const url = fs.exists.mock.calls[0]![0] as URL;
    expect(String(url)).toMatch(/english-to-german\.json$/);
    expect(String(url)).not.toMatch(/\.json\.json$/);
  });

  it('fails the build when a pair page references a file that does not exist', () => {
    fs.exists.mockReturnValue(false);

    expect(() => loadMeasurement('missing-pair', NOW)).toThrow(/does not exist/);
    expect(() => loadMeasurement('missing-pair', NOW)).toThrow(/AGENTS\.md R2/);
  });

  it('fails the build on malformed JSON rather than shipping a page with a hole', () => {
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue('{ not json');

    expect(() => loadMeasurement('english-to-german', NOW)).toThrow(/not valid JSON/);
  });

  it('fails the build with the offending field named when the shape is wrong', () => {
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue(JSON.stringify(validMeasurement({ qualityTier: 'S' })));

    expect(() => loadMeasurement('english-to-german', NOW)).toThrow(/harness contract/);
    expect(() => loadMeasurement('english-to-german', NOW)).toThrow(/qualityTier/);
  });

  it('names the root when the failing value is the document itself', () => {
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue('"a string, not an object"');

    expect(() => loadMeasurement('english-to-german', NOW)).toThrow(/\(root\)/);
  });

  it('refuses data older than the ceiling — stale figures are worse than none', () => {
    const stale = new Date(NOW.getTime() - (MAX_MEASUREMENT_AGE_DAYS + 1) * 86_400_000);
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue(JSON.stringify(validMeasurement({ measuredAt: stale.toISOString() })));

    expect(() => loadMeasurement('english-to-german', NOW)).toThrow(/over the/);
    expect(() => loadMeasurement('english-to-german', NOW)).toThrow(
      new RegExp(`${MAX_MEASUREMENT_AGE_DAYS}-day limit`),
    );
  });

  it('accepts data exactly at the ceiling', () => {
    const edge = new Date(NOW.getTime() - MAX_MEASUREMENT_AGE_DAYS * 86_400_000);
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue(JSON.stringify(validMeasurement({ measuredAt: edge.toISOString() })));

    expect(() => loadMeasurement('english-to-german', NOW)).not.toThrow();
  });
});

describe('listMeasurements', () => {
  it('returns every measurement on disk, sorted by pair', () => {
    fs.readdir.mockReturnValue(['german-to-english.json', 'english-to-german.json'] as never);
    fs.exists.mockReturnValue(true);
    fs.read.mockImplementation((url) =>
      JSON.stringify(
        validMeasurement({
          pair: String(url).includes('german-to-english')
            ? 'german-to-english'
            : 'english-to-german',
        }),
      ),
    );

    expect(listMeasurements(NOW).map((m) => m.pair)).toEqual([
      'english-to-german',
      'german-to-english',
    ]);
  });

  it('ignores anything that is not a JSON file', () => {
    fs.readdir.mockReturnValue(['README.md', 'english-to-german.json'] as never);
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue(JSON.stringify(validMeasurement()));

    expect(listMeasurements(NOW)).toHaveLength(1);
  });

  it('returns nothing before the harness has ever run', () => {
    fs.readdir.mockImplementation(() => {
      throw new Error('ENOENT');
    });

    expect(listMeasurements(NOW)).toEqual([]);
  });

  it('still fails the build when a file on disk is stale', () => {
    const stale = new Date(NOW.getTime() - (MAX_MEASUREMENT_AGE_DAYS + 1) * 86_400_000);
    fs.readdir.mockReturnValue(['english-to-german.json'] as never);
    fs.exists.mockReturnValue(true);
    fs.read.mockReturnValue(JSON.stringify(validMeasurement({ measuredAt: stale.toISOString() })));

    expect(() => listMeasurements(NOW)).toThrow(/over the/);
  });
});
