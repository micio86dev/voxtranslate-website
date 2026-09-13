/**
 * Blog content access.
 *
 * All reads happen at BUILD time. With `POCKETBASE_URL` unset — which is the case
 * here, and in any preview without a CMS — every function must fall back to the
 * bundled seed posts so `pnpm build` still succeeds.
 */
import { describe, expect, it } from 'vitest';
import { getPost, getPosts, getRelated, getTags } from './pocketbase';
import { FALLBACK_POSTS } from '../data/fallback-posts';
import { readingMinutes } from './content';
import { LOCALES } from './i18n';

describe('the bundled seed posts', () => {
  it('ship at least one post, so the blog is never empty in a preview', () => {
    expect(FALLBACK_POSTS.length).toBeGreaterThan(0);
  });

  it('give every post the fields a page needs to render', () => {
    for (const post of FALLBACK_POSTS) {
      expect(post.id).toBeTruthy();
      expect(post.slug).toMatch(/^[a-z0-9-]+$/);
      expect(post.title).toBeTruthy();
      expect(post.excerpt).toBeTruthy();
      expect(post.content).toBeTruthy();
      expect(post.author).toBeTruthy();
      expect(Number.isNaN(Date.parse(post.published_at))).toBe(false);
      expect(LOCALES).toContain(post.lang);
      expect(Array.isArray(post.tags)).toBe(true);
    }
  });

  it('has unique ids and slugs', () => {
    expect(new Set(FALLBACK_POSTS.map((p) => p.id)).size).toBe(FALLBACK_POSTS.length);
    expect(new Set(FALLBACK_POSTS.map((p) => p.slug)).size).toBe(FALLBACK_POSTS.length);
  });

  it('gives every post a cover to render', () => {
    for (const post of FALLBACK_POSTS) {
      expect(post.cover ?? post.coverUrl).toBeTruthy();
    }
  });
});

describe('getPosts', () => {
  it('falls back to the bundled posts when there is no CMS to reach', async () => {
    const posts = await getPosts('en');
    expect(posts).toHaveLength(FALLBACK_POSTS.length);
  });

  it('returns newest first', async () => {
    const dates = (await getPosts('en')).map((p) => Date.parse(p.published_at));
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);
  });

  it('shows every post in every locale — nothing is filtered by language', async () => {
    for (const locale of LOCALES) {
      expect(await getPosts(locale)).toHaveLength(FALLBACK_POSTS.length);
    }
  });

  it('stamps each post with the locale it was resolved to', async () => {
    for (const post of await getPosts('it')) expect(post.lang).toBe('it');
  });

  it('applies a translation when the locale has one', async () => {
    const translated = FALLBACK_POSTS.find((p) => p.i18n?.it?.title);
    if (!translated) return; // no translated seed post — nothing to assert
    const post = (await getPosts('it')).find((p) => p.slug === translated.slug)!;
    expect(post.title).toBe(translated.i18n!.it!.title);
    expect(post.title).not.toBe(translated.title);
  });

  it('falls back per field, not per post, when a translation is partial', async () => {
    const base = FALLBACK_POSTS[0]!;
    const post = (await getPosts('de')).find((p) => p.slug === base.slug)!;
    const german = base.i18n?.de;
    expect(post.title).toBe(german?.title || base.title);
    expect(post.excerpt).toBe(german?.excerpt || base.excerpt);
  });

  it('leaves the base-language post untouched', async () => {
    const base = FALLBACK_POSTS[0]!;
    const post = (await getPosts(base.lang)).find((p) => p.slug === base.slug)!;
    expect(post.title).toBe(base.title);
    expect(post.content).toBe(base.content);
  });

  it('computes reading time from the content actually rendered', async () => {
    for (const post of await getPosts('en')) {
      expect(post.readingMinutes).toBe(readingMinutes(post.content));
      expect(post.readingMinutes).toBeGreaterThanOrEqual(1);
    }
  });

  it('resolves an image for every post', async () => {
    for (const post of await getPosts('en')) expect(post.image).toBeTruthy();
  });
});

describe('getPost', () => {
  it('finds a post by slug', async () => {
    const slug = FALLBACK_POSTS[0]!.slug;
    const post = await getPost('en', slug);
    expect(post?.slug).toBe(slug);
  });

  it('returns null for an unknown slug rather than throwing', async () => {
    await expect(getPost('en', 'no-such-post')).resolves.toBeNull();
  });

  it('resolves the post to the requested locale', async () => {
    const post = await getPost('fr', FALLBACK_POSTS[0]!.slug);
    expect(post?.lang).toBe('fr');
  });
});

describe('getRelated', () => {
  it('never returns the post itself', async () => {
    const post = (await getPosts('en'))[0]!;
    const related = await getRelated('en', post);
    expect(related.map((p) => p.slug)).not.toContain(post.slug);
  });

  it('only returns posts that share a tag', async () => {
    const post = (await getPosts('en'))[0]!;
    const tags = new Set(post.tags);
    for (const other of await getRelated('en', post)) {
      expect(other.tags.some((t) => tags.has(t))).toBe(true);
    }
  });

  it('caps the list at three by default, and honours an explicit limit', async () => {
    const post = (await getPosts('en'))[0]!;
    expect((await getRelated('en', post)).length).toBeLessThanOrEqual(3);
    expect((await getRelated('en', post, 1)).length).toBeLessThanOrEqual(1);
  });

  it('returns nothing for a post with no tags rather than everything', async () => {
    const post = (await getPosts('en'))[0]!;
    await expect(getRelated('en', { ...post, tags: [] })).resolves.toEqual([]);
  });
});

describe('getTags', () => {
  it('returns each tag once', async () => {
    const tags = await getTags('en');
    expect(new Set(tags).size).toBe(tags.length);
  });

  it('returns them sorted, so the filter UI is stable between builds', async () => {
    const tags = await getTags('en');
    expect([...tags].sort()).toEqual(tags);
  });

  it('covers every tag any post carries', async () => {
    const tags = new Set(await getTags('en'));
    for (const post of await getPosts('en')) {
      for (const tag of post.tags) expect(tags.has(tag)).toBe(true);
    }
  });
});
