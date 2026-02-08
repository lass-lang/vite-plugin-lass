/**
 * Constants for vite-plugin-lass
 */

// Re-export from local plugin-utils
export {
  LASS_EXT,
  VIRTUAL_CSS_EXT,
  VIRTUAL_MODULE_CSS_EXT,
  IMPORT_STATEMENT_RE,
} from './plugin-utils.js';

/** Regex to match .lass file extensions */
export const LASS_FILE_RE = /\.lass$/;

/**
 * Vite-specific: Virtual module prefix for CSS Modules.
 * Vite uses \0 prefix to mark virtual modules.
 */
export const VITE_VIRTUAL_PREFIX = '\0';
