/**
 * @lass-lang/vite-plugin
 *
 * Vite plugin for processing .lass files with full module graph participation.
 * Transforms Lass source to JS modules that participate in Vite's module graph,
 * enabling shared mutable state between JavaScript and Lass files.
 *
 * The Story (Igloo Principle):
 * 1. resolveId: .lass imports -> resolve to actual .lass path
 *    Also handles CSS virtual module resolution
 * 2. transform: .lass file -> transpiled JS module (participates in module graph!)
 *    - Preserves preamble imports for real module graph participation
 *    - Injects CSS virtual module import for CSS loading
 * 3. load: CSS virtual module -> execute JS -> return CSS string
 * 4. handleHotUpdate: File changed -> invalidate affected modules
 *
 * Story 2.6: Module Graph Integration
 * - Preamble imports participate in Vite's real module graph
 * - Mutations persist across module boundaries
 * - No more data: URL isolation
 *
 * @module @lass-lang/vite-plugin
 */

import type { Plugin, ResolvedConfig } from 'vite';

// Types
export type { LassPluginOptions } from './lib/types.js';
import type { LassPluginOptions } from './lib/types.js';

// Steps (numbered to show the import flow)
import { createResolveId } from './lib/1-resolve.js';
import { createTransform } from './lib/2-transform.js';
import { createLoad } from './lib/3-load.js';
import { createHandleHotUpdate } from './lib/4-hmr.js';

/**
 * Creates a Vite plugin for processing .lass files with full module graph participation.
 *
 * @param options - Plugin configuration options
 * @returns Vite plugin
 */
export function lass(options: LassPluginOptions = {}): Plugin {
  const { verbose = false } = options;
  let config: ResolvedConfig | undefined;

  return {
    name: 'vite-plugin-lass',
    enforce: 'pre', // Run before Vite's CSS processing

    configResolved(resolvedConfig) {
      config = resolvedConfig;
    },

    // Step 1: Resolve .lass imports and CSS virtual module requests
    resolveId: createResolveId(() => config),

    // Step 2: Transform .lass files to JS modules
    transform: createTransform(verbose),

    // Step 3: Load CSS virtual modules
    load: createLoad(verbose),

    // Step 4: Handle hot module replacement
    handleHotUpdate: createHandleHotUpdate(verbose),
  };
}

export default lass;
