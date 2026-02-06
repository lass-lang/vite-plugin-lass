/**
 * Constants for vite-plugin-lass
 */

export const LASS_EXT = '.lass';
export const LASS_FILE_RE = /\.lass$/;

// CSS virtual module uses .lass.css suffix for Vite's CSS pipeline
export const LASS_CSS_SUFFIX = '.lass.css';

// CSS Modules virtual module prefix and suffix pattern: \0/path/file.module.css
export const CSS_MODULES_VIRTUAL_PREFIX = '\0';
export const CSS_MODULES_SUFFIX = '.module.css';

// Match import statements with relative paths, including those with import assertions
export const IMPORT_RE =
  /^(\s*import\s+(?:[\w*{}\s,]+\s+from\s+)?['"])(\.[^'"]+)(['"])(\s*(?:with\s+\{[^}]*\})?\s*;?\s*)$/gm;
