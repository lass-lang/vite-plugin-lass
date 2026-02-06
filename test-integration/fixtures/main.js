/**
 * Test fixture: Main entry point for module graph mutation test.
 * 
 * Import order matters here:
 * 1. First we import shared-state (state.value = 'initial')
 * 2. Then we import mutation.lass (which sets state.value = 'from-lass')
 * 3. After both imports, getStateValue() should return 'from-lass'
 * 
 * This proves that the Lass preamble participated in the real module graph.
 */

import { state } from './shared-state.js';
import './mutation.lass';

/**
 * Get the current value of shared state.
 * If module graph integration works, this returns 'from-lass'.
 * If it doesn't work (ephemeral context), this returns 'initial'.
 */
export function getStateValue() {
  return state.value;
}

/**
 * Export the state object for direct inspection.
 */
export { state };
