/**
 * Shared state module for testing module graph integration.
 * 
 * This module exports a mutable object that can be modified by any
 * module that imports it - including Lass preambles.
 * 
 * Module graph integration test: when a Lass file imports this module
 * and mutates `state.value`, that mutation should be visible to
 * other modules that import the same shared-state module.
 */

export const state = {
  value: 'initial',
};
