/**
 * Utility functions for vite-plugin-lass
 *
 * Plugin utilities are local to this package.
 * Core only provides transpilation.
 */

import { resolve, dirname } from 'node:path';
import { transpile } from '@lass-lang/core';
import {
  isVirtualCssPath,
  isVirtualModuleCssPath,
  fromVirtualCssPath,
  normalizePath,
  rewriteImportsForExecution,
  injectStyle,
  IMPORT_STATEMENT_RE,
} from './plugin-utils.js';
import { VITE_VIRTUAL_PREFIX } from './constants.js';

// Re-export utilities that are used by other modules
export { injectStyle, isVirtualCssPath, normalizePath, rewriteImportsForExecution };

/**
 * Check if an ID is a regular CSS virtual module request (.lass.css).
 * Uses core's isVirtualCssPath but excludes CSS Modules.
 */
export function isCssVirtualModule(id: string): boolean {
  return isVirtualCssPath(id) && !isVirtualModuleCssPath(id);
}

/**
 * Check if an ID is a Vite CSS Modules virtual module request (\0...module.css).
 * Vite-specific: uses \0 prefix for virtual modules.
 */
export function isCssModulesVirtual(id: string): boolean {
  return id.startsWith(VITE_VIRTUAL_PREFIX) && id.endsWith('.module.css');
}

/**
 * Extract the real .module.lass file path from a Vite CSS Modules virtual ID.
 * Virtual CSS Modules IDs have format: \0/path/to/file.module.css
 *
 * Note: Vite uses a different virtual path format than the shared convention.
 * Vite: \0/path/file.module.css -> /path/file.module.lass
 */
export function extractLassPathFromCssModulesVirtual(virtualId: string): string {
  // Remove \0 prefix and .module.css suffix, add .module.lass
  return virtualId.slice(1, -'.module.css'.length) + '.module.lass';
}

/**
 * Extract the real .lass file path from a CSS virtual module ID.
 * Uses core's fromVirtualCssPath for the shared .lass.css convention.
 */
export function extractLassPathFromCssVirtual(virtualId: string): string {
  return fromVirtualCssPath(virtualId);
}

/**
 * Transpile .lass source and track dependencies for HMR.
 *
 * This wraps core's transpile() and adds HMR dependency tracking,
 * which is Vite-specific functionality.
 */
export function transpileSource(
  source: string,
  lassPath: string,
  addWatchFile: (file: string) => void
): { code: string; dependencies: string[] } {
  const result = transpile(source, { filename: lassPath });
  const dependencies: string[] = [];
  const lassDir = dirname(lassPath);

  const importMatches = result.code.matchAll(IMPORT_STATEMENT_RE);
  for (const match of importMatches) {
    const relativePath = match[2];
    if (relativePath) {
      const absolutePath = resolve(lassDir, relativePath);
      dependencies.push(absolutePath);
      addWatchFile(absolutePath);
    }
  }

  return { code: result.code, dependencies };
}
