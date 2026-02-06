/**
 * Shared state module for demonstrating module graph integration.
 * Story 2.6: Module Graph Integration
 *
 * This module exports a mutable object that can be modified by any
 * module that imports it - including Lass preambles.
 */

export const sharedState = {
  fromLass: 'initial',
  counter: 0,
};
