/**
 * The CMS-reachable path.
 *
 * `POCKETBASE_URL` is read once at module load, so each test stubs the env and
 * re-imports. The `pocketbase` client itself is mocked — a build must never depend on
 * a running CMS, which is the entire reason the fallback exists.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const PB_URL = 'https://cms.example.test';

const getFullList = vi.fn();

vi.mock('pocketbase', () => ({
  default: class {
    constructor(readonly url: string) {}
    collection() {
      return { getFullList };
    }
  },
}));

/** One PocketBase record, with its "YYYY-MM-DD HH:MM:SS.mmmZ" date serialisation. */
function record(overrides: Record<string, unknown> = {}) {
  return {
    id: 'rec1',
    collectionId: 'col1',
    title: 'Live translation, measured',
    slug: 'live-translation-measured',
    excerpt: 'What the numbers say.',
    content: '<p>Body</p>',
    author: 'Ada Lovelace',
    published_at: '2026-08-01 09:00:00.000Z',
    lang: 'en',
    tags: ['latency'],
    ...overrides,
  };
}

/** Import the module fresh with POCKETBASE_URL set. */
async function withCms() {
  vi.resetModules();
  vi.stubEnv('POCKETBASE_URL', PB_URL);
  return import('./pocketbase');
}

beforeEach(() => {
  getFullList.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('reading from the CMS', () => {
  it('asks only for published posts, newest first', async () => {
    getFullList.mockResolvedValue([record()]);
    const { getPosts } = await withCms();

    await getPosts('en');

    expect(getFullList).toHaveBeenCalledWith({
      filter: 'published = true',
      sort: '-published_at',
    });
  });

  it('maps a record onto a render-ready post', async () => {
    getFullList.mockResolvedValue([record()]);
    const { getPosts } = await withCms();

    const [post] = await getPosts('en');

    expect(post).toMatchObject({
      id: 'rec1',
      slug: 'live-translation-measured',
      title: 'Live translation, measured',
      author: 'Ada Lovelace',
      lang: 'en',
      tags: ['latency'],
    });
    expect(post!.readingMinutes).toBeGreaterThanOrEqual(1);
  });

  it('normalises PocketBase dates to ISO', async () => {
    getFullList.mockResolvedValue([
      record({ published_at: '2026-08-01 09:00:00.000Z', updated: '2026-08-02 10:30:00.000Z' }),
    ]);
    const { getPosts } = await withCms();

    const [post] = await getPosts('en');

    expect(post!.published_at).toBe('2026-08-01T09:00:00.000Z');
    expect(post!.updated).toBe('2026-08-02T10:30:00.000Z');
  });

  it('keeps an unparseable date as-is rather than inventing one', async () => {
    getFullList.mockResolvedValue([record({ published_at: 'not a date' })]);
    const { getPosts } = await withCms();

    expect((await getPosts('en'))[0]!.published_at).toBe('not a date');
  });

  it('leaves an empty date empty', async () => {
    getFullList.mockResolvedValue([record({ published_at: '' })]);
    const { getPosts } = await withCms();

    expect((await getPosts('en'))[0]!.published_at).toBe('');
  });

  it('omits `updated` when the record has none', async () => {
    getFullList.mockResolvedValue([record()]);
    const { getPosts } = await withCms();

    expect((await getPosts('en'))[0]!.updated).toBeUndefined();
  });

  it('builds an absolute file URL for a cover', async () => {
    getFullList.mockResolvedValue([record({ cover: 'hero.png' })]);
    const { getPosts } = await withCms();

    expect((await getPosts('en'))[0]!.image).toBe(`${PB_URL}/api/files/col1/rec1/hero.png`);
  });

  it('leaves the image unset when the record has no cover', async () => {
    getFullList.mockResolvedValue([record()]);
    const { getPosts } = await withCms();

    expect((await getPosts('en'))[0]!.image).toBeUndefined();
  });

  it('defaults a record with no language to the default locale', async () => {
    getFullList.mockResolvedValue([record({ lang: '' })]);
    const { getPosts } = await withCms();

    // Resolved to the requested locale, with the base fields intact.
    expect((await getPosts('it'))[0]!.title).toBe('Live translation, measured');
  });

  it('tolerates tags that are not an array', async () => {
    getFullList.mockResolvedValue([record({ tags: 'latency' })]);
    const { getPosts } = await withCms();

    expect((await getPosts('en'))[0]!.tags).toEqual([]);
  });

  it('turns empty SEO overrides into undefined rather than empty strings', async () => {
    getFullList.mockResolvedValue([record({ seo_title: '', seo_desc: '' })]);
    const { getPosts } = await withCms();

    expect((await getPosts('en'))[0]!.seo_title).toBeUndefined();
    expect((await getPosts('en'))[0]!.seo_desc).toBeUndefined();
  });

  it('keeps SEO overrides when the record carries them', async () => {
    getFullList.mockResolvedValue([record({ seo_title: 'SEO title', seo_desc: 'SEO desc' })]);
    const { getPosts } = await withCms();

    expect((await getPosts('en'))[0]).toMatchObject({
      seo_title: 'SEO title',
      seo_desc: 'SEO desc',
    });
  });

  it('applies a stored translation for the requested locale', async () => {
    getFullList.mockResolvedValue([
      record({ i18n: { it: { title: 'Traduzione dal vivo, misurata' } } }),
    ]);
    const { getPosts } = await withCms();

    const [post] = await getPosts('it');
    expect(post!.title).toBe('Traduzione dal vivo, misurata');
    // Untranslated fields still fall back to the base language, per field.
    expect(post!.excerpt).toBe('What the numbers say.');
  });

  it('ignores an i18n value that is not an object', async () => {
    getFullList.mockResolvedValue([record({ i18n: 'nope' })]);
    const { getPosts } = await withCms();

    expect((await getPosts('it'))[0]!.title).toBe('Live translation, measured');
  });
});

describe('when the CMS is unreachable', () => {
  it('falls back to the bundled posts so the build still succeeds', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    getFullList.mockRejectedValue(new Error('ECONNREFUSED'));
    const { getPosts } = await withCms();
    const { FALLBACK_POSTS } = await import('../data/fallback-posts');

    const posts = await getPosts('en');

    expect(posts).toHaveLength(FALLBACK_POSTS.length);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(PB_URL));
  });

  it('says which host it could not reach, without crashing on a non-Error', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    getFullList.mockRejectedValue('socket hang up');
    const { getPosts } = await withCms();

    await expect(getPosts('en')).resolves.toBeInstanceOf(Array);
    expect(warn).toHaveBeenCalled();
  });
});
