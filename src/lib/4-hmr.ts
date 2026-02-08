/**
 * Step 4: HMR (Hot Module Replacement)
 *
 * Tracks dependencies and handles file changes:
 * - .lass file changed -> invalidate JS and CSS modules
 * - dependency changed (e.g., tokens.json) -> invalidate dependent .lass files
 */

import type { ModuleNode, HmrContext } from 'vite';
import { LASS_FILE_RE } from './constants.js';
import { toVirtualCssPath } from './plugin-utils.js';
import { depToLassMap } from './state.js';

/**
 * Find all modules affected by a file change.
 */
export function findAffectedModules(
  file: string,
  server: HmrContext['server'],
  verbose: boolean
): ModuleNode[] {
  const affectedModules: ModuleNode[] = [];

  // Check if a .lass file changed directly
  if (LASS_FILE_RE.test(file)) {
    const jsMod = server.moduleGraph.getModuleById(file);
    if (jsMod) {
      server.moduleGraph.invalidateModule(jsMod);
      affectedModules.push(jsMod);

      if (verbose) {
        console.log(`[lass] HMR update: ${file}`);
      }
    }

    const cssVirtualId = toVirtualCssPath(file);
    const cssMod = server.moduleGraph.getModuleById(cssVirtualId);
    if (cssMod) {
      server.moduleGraph.invalidateModule(cssMod);
      affectedModules.push(cssMod);
    }
  }

  // Check if a dependency changed
  const lassFiles = depToLassMap.get(file);
  if (lassFiles) {
    for (const lassPath of lassFiles) {
      const jsMod = server.moduleGraph.getModuleById(lassPath);
      if (jsMod) {
        server.moduleGraph.invalidateModule(jsMod);
        affectedModules.push(jsMod);

        if (verbose) {
          console.log(`[lass] HMR update (dep changed): ${lassPath}`);
        }
      }

      const cssVirtualId = toVirtualCssPath(lassPath);
      const cssMod = server.moduleGraph.getModuleById(cssVirtualId);
      if (cssMod) {
        server.moduleGraph.invalidateModule(cssMod);
        affectedModules.push(cssMod);
      }
    }
  }

  return affectedModules;
}

export function createHandleHotUpdate(verbose: boolean) {
  return function handleHotUpdate({
    file,
    server,
  }: {
    file: string;
    server: HmrContext['server'];
  }): ModuleNode[] | undefined {
    const affectedModules = findAffectedModules(file, server, verbose);
    return affectedModules.length > 0 ? affectedModules : undefined;
  };
}
