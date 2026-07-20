import { defineConfig } from 'vitest/config';

/**
 * Unit tests: headless core logic driven with happy-dom.
 * Browser/interaction and theming are covered by Playwright (see playwright.config.ts).
 */
export default defineConfig({
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['tests/unit/**/*.{test,spec}.ts'],
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.d.ts', 'src/index.ts', 'src/i18n/**'],
      reporter: ['text', 'html', 'lcov'],
      // Soft gate in §0.6; tightened in §5.1.
      thresholds: {
        statements: 60,
        branches: 60,
        functions: 60,
        lines: 60,
      },
    },
  },
});
