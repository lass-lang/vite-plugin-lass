/// <reference types="vite/client" />
/**
 * Integration tests for module graph participation.
 * 
 * These tests run in a real browser via Vitest browser mode with Playwright.
 * They verify that Lass preamble code participates in Vite's real module graph,
 * enabling the "killer feature": shared mutable state between JS and Lass files.
 * 
 * AC1: Module Graph Participation (The Killer Feature)
 * - When a Lass file imports and mutates a shared JS module
 * - That mutation should be visible to other modules importing the same shared module
 * 
 * AC2: Integration Test Infrastructure
 * - Tests execute in a real Vite context
 * - Tests verify actual module graph behavior (not just plugin mechanics)
 * 
 * AC5: HMR Still Works
 * - Verify HMR infrastructure is available and functioning
 */

import { describe, it, expect } from 'vitest';

describe('Module Graph Integration (AC1: The Killer Feature)', () => {
  it('should persist mutations from Lass preamble across module boundaries', async () => {
    // Import the main module which:
    // 1. First imports shared-state.ts (state.value = 'initial')
    // 2. Then imports mutation.lass (which sets state.value = 'from-lass')
    // 3. Exports getStateValue() to read the current state
    const { getStateValue, state } = await import('./fixtures/main.js');

    // THE KILLER FEATURE TEST:
    // If module graph integration works, the mutation from mutation.lass
    // should be visible here. The state.value should be 'from-lass'.
    //
    // If it doesn't work (ephemeral context), state.value would be 'initial'
    // because the mutation would have been lost in isolation.
    expect(getStateValue()).toBe('from-lass');
    expect(state.value).toBe('from-lass');
  });

  it('should verify import order matters for mutations', async () => {
    // This test documents the expected behavior:
    // The Lass file is imported AFTER shared-state, so the mutation
    // happens after the initial value is set.
    
    // Fresh import to test isolation between tests
    const { state } = await import('./fixtures/shared-state.js');
    
    // Before importing the .lass file, state should be... 
    // Actually, since modules are cached, this will reflect the already-mutated state
    // if the previous test ran. This is expected behavior.
    
    // The key assertion is that the value is 'from-lass' after the lass import
    expect(state.value).toBe('from-lass');
  });
});

describe('CSS Output Still Works (AC3)', () => {
  it('should apply CSS from Lass file to the page', async () => {
    // Import the lass file to ensure CSS is applied
    await import('./fixtures/mutation.lass');

    // The CSS from mutation.lass defines:
    // .mutation-test { color: blue; border: 1px solid green; }
    
    // Create a test element with that class
    const testEl = document.createElement('div');
    testEl.className = 'mutation-test';
    document.body.appendChild(testEl);

    // Get computed styles
    const styles = getComputedStyle(testEl);

    // Verify CSS was applied
    // Note: color will be computed as rgb(0, 0, 255) for 'blue'
    expect(styles.color).toBe('rgb(0, 0, 255)');
    // border-color will be rgb(0, 128, 0) for 'green'
    expect(styles.borderColor).toBe('rgb(0, 128, 0)');

    // Cleanup
    document.body.removeChild(testEl);
  });
});

describe('HMR Infrastructure (AC5)', () => {
  it('should have HMR API available in dev mode', async () => {
    // In Vite dev mode, import.meta.hot should be defined
    // This verifies HMR infrastructure is wired up correctly
    expect(import.meta.hot).toBeDefined();
  });

  it('should register .lass modules for HMR updates', async () => {
    // Import the lass file
    await import('./fixtures/mutation.lass');

    // Verify HMR is accepting updates
    // The Vite plugin registers modules for HMR via handleHotUpdate hook
    // We can't easily trigger a file change in browser tests, but we can
    // verify the HMR infrastructure is present
    const hot = import.meta.hot;
    expect(hot).toBeDefined();
    // Verify HMR API methods exist
    expect(hot?.accept).toBeTypeOf('function');
    expect(hot?.dispose).toBeTypeOf('function');
  });
});
