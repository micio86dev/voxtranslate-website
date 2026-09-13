import { describe, expect, it } from 'vitest';
import { processContent, readingMinutes } from './content';

describe('processContent', () => {
  it('gives every h2 and h3 a stable id and lists them in order', () => {
    const { html, toc } = processContent('<h2>Getting started</h2><p>x</p><h3>Install</h3>');

    expect(toc).toEqual([
      { id: 'getting-started', text: 'Getting started', level: 2 },
      { id: 'install', text: 'Install', level: 3 },
    ]);
    expect(html).toContain('<h2 id="getting-started">Getting started</h2>');
    expect(html).toContain('<h3 id="install">Install</h3>');
  });

  it('leaves h1 and h4 alone', () => {
    const { html, toc } = processContent('<h1>Title</h1><h4>Aside</h4>');
    expect(toc).toEqual([]);
    expect(html).toBe('<h1>Title</h1><h4>Aside</h4>');
  });

  it('strips accents so the anchor is URL-safe', () => {
    expect(processContent('<h2>Traduzione così però</h2>').toc[0]?.id).toBe('traduzione-cosi-pero');
  });

  it('strips nested markup from both the id and the TOC text', () => {
    const { toc } = processContent('<h2>Why <strong>latency</strong> matters</h2>');
    expect(toc[0]).toEqual({ id: 'why-latency-matters', text: 'Why latency matters', level: 2 });
  });

  it('keeps the inner markup in the rendered heading', () => {
    const { html } = processContent('<h2>Why <strong>latency</strong> matters</h2>');
    expect(html).toContain('<strong>latency</strong>');
  });

  it('disambiguates repeated headings instead of producing duplicate anchors', () => {
    // The suffix is appended to the candidate already carrying one, so the third
    // "Setup" reads `setup-2-3` rather than `setup-3`. Ugly, but every anchor on the
    // page is unique and stable, which is what a deep link needs.
    const { toc } = processContent('<h2>Setup</h2><h3>Setup</h3><h2>Setup</h2>');
    expect(toc.map((t) => t.id)).toEqual(['setup', 'setup-2', 'setup-2-3']);
    expect(new Set(toc.map((t) => t.id)).size).toBe(3);
  });

  it('falls back to a positional id for a heading with no usable text', () => {
    const { toc } = processContent('<h2>***</h2>');
    expect(toc[0]?.id).toBe('section-1');
  });

  it('replaces an author-supplied id rather than emitting two', () => {
    const { html } = processContent('<h2 id="old" class="lead">Intro</h2>');
    expect(html).toBe('<h2 class="lead" id="intro">Intro</h2>');
    expect(html.match(/id=/g)).toHaveLength(1);
  });

  it('keeps other attributes on the heading', () => {
    const { html } = processContent('<h2 data-x="1">Intro</h2>');
    expect(html).toContain('data-x="1"');
  });

  it('caps a very long heading id', () => {
    const long = 'a'.repeat(200);
    expect(processContent(`<h2>${long}</h2>`).toc[0]?.id.length).toBe(60);
  });

  it('handles multi-line heading content', () => {
    const { toc } = processContent('<h2>\n  Real-time\n  translation\n</h2>');
    expect(toc[0]?.text).toBe('Real-time\n  translation');
    expect(toc[0]?.id).toBe('real-time-translation');
  });

  it('returns empty content untouched', () => {
    expect(processContent('')).toEqual({ html: '', toc: [] });
  });
});

describe('readingMinutes', () => {
  it('never returns less than a minute', () => {
    expect(readingMinutes('<p>Hi</p>')).toBe(1);
    expect(readingMinutes('')).toBe(1);
  });

  it('counts words at roughly 200 per minute', () => {
    expect(readingMinutes(`<p>${'word '.repeat(400)}</p>`)).toBe(2);
    expect(readingMinutes(`<p>${'word '.repeat(1000)}</p>`)).toBe(5);
  });

  it('does not count markup as words', () => {
    const bare = `<p>${'word '.repeat(200)}</p>`;
    const wrapped = `<div class="a"><section><p>${'word '.repeat(200)}</p></section></div>`;
    expect(readingMinutes(wrapped)).toBe(readingMinutes(bare));
  });

  it('collapses whitespace instead of counting it', () => {
    expect(readingMinutes('<p>one     two\n\n\tthree</p>')).toBe(1);
  });
});
