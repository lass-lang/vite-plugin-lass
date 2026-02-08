import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: ['**/*.d.ts'],
      // Enforce coverage thresholds - tests fail if coverage drops
      thresholds: {
        lines: 100,
        functions: 100,
        statements: 100,
        branches: 88, // Acceptable: defensive fallbacks on lines 53, 97
      },
    },
  },
});
