/**
 * Step 3: load
 *
 * For CSS virtual modules (.lass.css or \0...module.css):
 * 1. Extract the real .lass file path
 * 2. Read and transpile the .lass file
 * 3. Execute in isolation to get CSS string
 * 4. Return CSS to Vite's CSS pipeline
 *
 * Note: Execution happens in isolation (data: URL), so shared
 * mutable state doesn't work. The transform hook puts JS in
 * Vite's module graph, but CSS extraction is separate.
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
