/**
 * Utility functions for vite-plugin-lass
 */

import { posix, resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { transpile } from '@lass-lang/core';
import {
  LASS_EXT,
  LASS_CSS_SUFFIX,
  CSS_MODULES_VIRTUAL_PREFIX,
  CSS_MODULES_SUFFIX,
  IMPORT_RE,
} from './constants.js';

/**
 * Normalize path for cross-platform compatibility.
 * Virtual module IDs should use forward slashes.
 */
export function normalizePath(path: string): string {
  return path.split(/[\\/]/).join(posix.sep);
}

/**
 * Check if an ID is a regular CSS virtual module request (.lass.css).
 */
export function isCssVirtualModule(id: string): boolean {
  return id.endsWith(LASS_CSS_SUFFIX);
}

/**
 * Check if an ID is a CSS Modules virtual module request (\0...module.css).
 */
export function isCssModulesVirtual(id: string): boolean {
  return id.startsWith(CSS_MODULES_VIRTUAL_PREFIX) && id.endsWith(CSS_MODULES_SUFFIX);
}

/**
 * Extract the real .module.lass file path from a CSS Modules virtual ID.
 * Virtual CSS Modules IDs have format: \0/path/to/file.module.css
 */
export function extractLassPathFromCssModulesVirtual(virtualId: string): string {
  return virtualId.slice(1, -CSS_MODULES_SUFFIX.length) + '.module.lass';
}

/**
 * Extract the real .lass file path from a CSS virtual module ID.
 * Virtual CSS IDs have format: /path/to/file.lass.css
 */
export function extractLassPathFromCssVirtual(virtualId: string): string {
  return virtualId.slice(0, -LASS_CSS_SUFFIX.length) + LASS_EXT;
}

/**
 * Transpile .lass source and track dependencies for HMR.
 */
export function transpileSource(
  source: string,
  lassPath: string,
  addWatchFile: (file: string) => void
): { code: string; dependencies: string[] } {
  const result = transpile(source, { filename: lassPath });
  const dependencies: string[] = [];
  const lassDir = dirname(lassPath);

  const importMatches = result.code.matchAll(IMPORT_RE);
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

/**
 * Rewrite relative imports to absolute file:// URLs for server-side execution.
 */
export function rewriteImportsForExecution(code: string, lassDir: string): string {
  return code.replace(IMPORT_RE, (_match, prefix, relativePath, suffix, trailing) => {
    const absolutePath = resolve(lassDir, relativePath);
    const fileUrl = pathToFileURL(absolutePath).href;

    let assertion = '';
    if (trailing.includes('with')) {
      assertion = '';
    } else if (relativePath.endsWith('.json')) {
      assertion = " with { type: 'json' }";
    }
    return `${prefix}${fileUrl}${suffix}${assertion}${trailing}`;
  });
}

/**
 * Execute transpiled JS module server-side and extract CSS string.
 * Uses dynamic import with data: URL.
 */
export async function executeModule(jsCode: string): Promise<string> {
  const dataUrl = `data:text/javascript,${encodeURIComponent(jsCode)}`;
  const module = await import(dataUrl);
  return module.default as string;
}
