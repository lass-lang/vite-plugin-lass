/**
 * Vitest browser mode configuration for integration tests.
 * 
 * These tests run in a real browser (Chromium via Playwright) to verify
 * that Lass files participate in Vite's module graph correctly.
 * 
 * The key test case: when a Lass preamble mutates a shared JS module,
 * that mutation should be visible to other modules that import the same
 * shared module. This is what differentiates Lass from other CSS preprocessors.
 */

import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import lass from './src/index.js';

export default defineConfig({
  plugins: [lass({ verbose: true })],
  test: {
    name: 'integration',
    include: ['test-integration/**/*.browser.test.ts'],
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      instances: [{ browser: 'chromium' }],
    },
  },
});
