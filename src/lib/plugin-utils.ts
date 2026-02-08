/**
 * Plugin utilities for vite-plugin-lass
 *
 * Re-exports shared utilities from @lass-lang/plugin-utils
 * and provides Vite-specific CSS injection.
 */

// Re-export all shared utilities
export {
  LASS_EXT,
  VIRTUAL_CSS_EXT,
  VIRTUAL_MODULE_CSS_EXT,
  IMPORT_STATEMENT_RE,
  toVirtualCssPath,
  fromVirtualCssPath,
  isVirtualCssPath,
  isVirtualModuleCssPath,
  normalizePath,
  rewriteImportsForExecution,
} from '@lass-lang/plugin-utils';

// ============================================================================
// CSS INJECTION (Vite-specific)
// ============================================================================

/**
 * Execute transpiled Lass JS module and extract the CSS string.
 *
 * Uses data: URL dynamic import which works well in Vite's SSR context.
 * The transpiled module must export the CSS string as its default export.
 *
 * @param jsCode - Transpiled JS module code
 * @returns The CSS string from the module's default export
 */
export async function injectStyle(jsCode: string): Promise<string> {
  const base64 = Buffer.from(jsCode).toString('base64');
  const dataUrl = `data:text/javascript;base64,${base64}`;
  const module = await import(dataUrl);
  return module.default as string;
}
