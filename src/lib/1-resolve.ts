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
import { LASS_FILE_RE, LASS_EXT, VITE_VIRTUAL_PREFIX } from './constants.js';
import { isVirtualCssPath } from './plugin-utils.js';
import { normalizePath } from './utils.js';

export function createResolveId(getConfig: () => ResolvedConfig | undefined) {
  return function resolveId(source: string, importer: string | undefined): string | null {
    // Handle CSS virtual module requests (.lass.css or .lass.module.css)
    if (isVirtualCssPath(source)) {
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

    // For CSS Modules (.module.lass), return Vite virtual .module.css
    // Vite-specific: Uses \0 prefix and .module.css suffix for CSS Modules handling
    // This differs from the shared convention (.lass.module.css) because Vite
    // requires .module.css suffix for its CSS Modules scoping.
    if (normalizedPath.includes('.module.')) {
      return VITE_VIRTUAL_PREFIX + normalizedPath.slice(0, -LASS_EXT.length) + '.css';
    }

    // For regular .lass files, return the actual path
    return normalizedPath;
  };
}
