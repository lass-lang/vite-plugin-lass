/**
 * Step 2: transform
 *
 * For regular .lass files (not .module.lass):
 * 1. Read the .lass file
 * 2. Transpile to JS module
 * 3. Inject CSS virtual module import
 * 4. Return JS that participates in Vite's module graph
 *
 * The returned JS:
 * - import '/path/file.lass.css';  <- triggers load hook for CSS
 * - <transpiled preamble code>
 * - export default `<css>`;
 */

import { readFile } from 'node:fs/promises';
import { LASS_FILE_RE } from './constants.js';
import { toVirtualCssPath } from './plugin-utils.js';
import { transpileSource } from './utils.js';
import { trackForHMR } from './state.js';

interface TransformContext {
  addWatchFile: (file: string) => void;
}

export function createTransform(verbose: boolean) {
  return async function transform(
    this: TransformContext,
    _code: string,
    id: string
  ): Promise<{ code: string; map: null } | null> {
    // Only handle regular .lass files (not .module.lass)
    if (!LASS_FILE_RE.test(id) || id.includes('.module.')) {
      return null;
    }

    if (verbose) {
      console.log(`[lass] transforming ${id}`);
    }

    try {
      this.addWatchFile(id);
      const source = await readFile(id, 'utf-8');

      const { code: transpiled, dependencies } = transpileSource(source, id, (file) =>
        this.addWatchFile(file)
      );

      if (verbose) {
        console.log(`[lass] transpiled ${id}`);
      }

      // CSS virtual module ID triggers Vite's CSS pipeline
      const cssVirtualModuleId = toVirtualCssPath(id);

      trackForHMR(id, cssVirtualModuleId, dependencies);

      // JS module with CSS import + transpiled code
      const jsModule = `import '${cssVirtualModuleId}';\n${transpiled}`;

      return { code: jsModule, map: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`[vite-plugin-lass] Failed to transform ${id}: ${message}`);
    }
  };
}
