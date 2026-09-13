import { defineConfig } from 'vitest/config';

// Unit tests for the marketing site's logic modules: i18n lookup, SEO metadata and
// route tables, the sitemap builders, the pricing/engine snapshots, the PocketBase
// client and the measurement figures. The .astro pages themselves are covered by the
// build, the schema gate and Lighthouse, not here.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      // Whole directories, never an allowlist: a module added without tests has to
      // show up as a gap. `all` (the vitest default) reports untouched files too.
      include: ['src/lib/**/*.ts', 'src/data/**/*.ts', 'src/content/schemas.ts'],
      exclude: ['**/*.test.ts', '**/*.d.ts'],
      reporter: ['text', 'json-summary'],
      reportsDirectory: './coverage-unit',
      thresholds: { lines: 85, functions: 85 },
    },
  },
});
