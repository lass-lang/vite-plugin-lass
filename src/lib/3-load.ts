/**
 * Step 3: load
 *
 * For CSS virtual modules (.lass.css or \0...module.css):
 * 1. Extract the real .lass file path
 * 2. Read and transpile the .lass file
 * 3. Execute in isolation to get CSS string
 * 4. Return CSS to Vite's CSS pipeline
 *
 * Note on module graph participation (Story 2.6):
 * - The transform hook (Step 2) puts JS preamble code in Vite's real module graph
 * - Imports and mutations in preamble DO participate in the module graph
 * - This load hook executes in isolation (data: URL) only for CSS extraction
 * - The isolation here is intentional: we just need the CSS output string
 * - Module graph benefits (shared state, HMR) come from the transform hook
 */

import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import {
  isCssVirtualModule,
  isCssModulesVirtual,
  extractLassPathFromCssVirtual,
  extractLassPathFromCssModulesVirtual,
  transpileSource,
  rewriteImportsForExecution,
  executeModule,
} from './utils.js';

interface LoadContext {
  addWatchFile: (file: string) => void;
}

export function createLoad(verbose: boolean) {
  return async function load(this: LoadContext, id: string): Promise<string | null> {
    let lassPath: string | null = null;

    if (isCssVirtualModule(id)) {
      lassPath = extractLassPathFromCssVirtual(id);
    } else if (isCssModulesVirtual(id)) {
      lassPath = extractLassPathFromCssModulesVirtual(id);
    }

    if (!lassPath) {
      return null;
    }

    if (verbose) {
      console.log(`[lass] loading CSS for ${lassPath}`);
    }

    try {
      this.addWatchFile(lassPath);

      const source = await readFile(lassPath, 'utf-8');
      const lassDir = dirname(lassPath);
      const { code: transpiled } = transpileSource(source, lassPath, (file) =>
        this.addWatchFile(file)
      );

      const executableCode = rewriteImportsForExecution(transpiled, lassDir);
      const css = await executeModule(executableCode);

      return css;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`[vite-plugin-lass] Failed to load CSS for ${lassPath}: ${message}`);
    }
  };
}
