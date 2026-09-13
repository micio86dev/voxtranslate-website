import { describe, expect, it } from 'vitest';
import { brandIcon, icon } from './icons';
import { SOCIAL, type SocialNetwork } from './site';

const PRODUCT_GLYPHS = [
  'mic',
  'video',
  'monitor',
  'chat',
  'leave',
  'users',
  'recording',
  'subtitle',
  'sparkles',
  'browser',
  'volume',
  'sliders',
  'shield',
  'lock',
  'mail',
];

describe('icon', () => {
  it('draws a stroke glyph in currentColor', () => {
    const svg = icon('mic');
    expect(svg).toContain('stroke="currentColor"');
    expect(svg).toContain('fill="none"');
    expect(svg).toContain('stroke-width="2"');
    expect(svg).toContain('viewBox="0 0 24 24"');
  });

  it('hides the glyph from assistive tech, since the label lives on the container', () => {
    expect(icon('mic')).toContain('aria-hidden="true"');
    expect(icon('mic')).toContain('focusable="false"');
  });

  it('defaults to 22px and honours an explicit size', () => {
    expect(icon('mic')).toContain('width="22" height="22"');
    expect(icon('mic', 40)).toContain('width="40" height="40"');
  });

  it('has path data for every glyph the site references', () => {
    for (const name of PRODUCT_GLYPHS) {
      const svg = icon(name);
      expect(svg, name).toMatch(/<(path|rect|circle|line|polyline)/);
    }
  });

  it('renders an empty but valid SVG for an unknown name rather than throwing', () => {
    const svg = icon('not-a-glyph');
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    expect(svg).not.toMatch(/<path/);
  });

  it('keeps every glyph on the same 24x24 grid', () => {
    for (const name of PRODUCT_GLYPHS) {
      expect(icon(name), name).toContain('viewBox="0 0 24 24"');
    }
  });
});

describe('brandIcon', () => {
  it('draws a filled silhouette, not an outline', () => {
    // Rendering a brand mark through icon() would draw its outline and look broken.
    const svg = brandIcon('tiktok');
    expect(svg).toContain('fill="currentColor"');
    expect(svg).not.toContain('stroke="currentColor"');
  });

  it('carries a mark for every social network in the footer', () => {
    for (const network of Object.keys(SOCIAL) as SocialNetwork[]) {
      expect(brandIcon(network), network).toMatch(/<path/);
    }
  });

  it('is hidden from assistive tech, because the link already has a name', () => {
    expect(brandIcon('linkedin')).toContain('aria-hidden="true"');
    expect(brandIcon('linkedin')).toContain('focusable="false"');
  });

  it('defaults to 20px and honours an explicit size', () => {
    expect(brandIcon('facebook')).toContain('width="20" height="20"');
    expect(brandIcon('facebook', 32)).toContain('width="32" height="32"');
  });

  it('renders an empty but valid SVG for an unknown brand', () => {
    expect(brandIcon('myspace')).toContain('</svg>');
    expect(brandIcon('myspace')).not.toMatch(/<path/);
  });

  it('carries its own class so brand marks can be styled apart', () => {
    expect(brandIcon('tiktok')).toContain('class="ico ico-brand"');
    expect(icon('mic')).toContain('class="ico"');
  });
});
