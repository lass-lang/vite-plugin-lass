/**
 * Step 1: resolveId
 *
 * When Vite encounters `import './styles.lass'`:
 * - CSS virtual module request (.lass.css) -> pass through
 * - .module.lass -> virtual .module.css (for Vite's CSS Modules)
 * - Regular .lass -> actual file path (for transform to handle)
 */

import type { ResolvedConfig } from 'vite';
import { resolve, dirname } from 'node:path';
import { LASS_EXT, LASS_FILE_RE, LASS_CSS_SUFFIX } from './constants.js';
import { normalizePath, isCssVirtualModule } from './utils.js';

export function createResolveId(getConfig: () => ResolvedConfig | undefined) {
  return function resolveId(source: string, importer: string | undefined): string | null {
    // Handle CSS virtual module requests
    if (isCssVirtualModule(source)) {
      return source;
    }

    if (!LASS_FILE_RE.test(source)) {
      return null;
    }

    const config = getConfig();
    const resolved = importer
      ? resolve(dirname(importer), source)
      : resolve(config?.root ?? process.cwd(), source);

    const normalizedPath = normalizePath(resolved);

    // For CSS Modules (.module.lass), return virtual .module.css
    if (normalizedPath.includes('.module.')) {
      return '\0' + normalizedPath.slice(0, -LASS_EXT.length) + '.css';
    }

    // For regular .lass files, return the actual path
    return normalizedPath;
  };
}
