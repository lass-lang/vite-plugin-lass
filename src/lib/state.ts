/**
 * Shared state for HMR tracking
 *
 * Separated to avoid circular dependencies between transform and hmr modules.
 */

/** Map from .lass file path to CSS virtual module ID */
export const lassToVirtualMap = new Map<string, string>();

/** Map from dependency file path to .lass files that import it */
export const depToLassMap = new Map<string, Set<string>>();

/**
 * Track .lass file and its dependencies for HMR.
 */
export function trackForHMR(
  lassPath: string,
  cssVirtualId: string,
  dependencies: string[]
): void {
  lassToVirtualMap.set(lassPath, cssVirtualId);

  for (const dep of dependencies) {
    if (!depToLassMap.has(dep)) {
      depToLassMap.set(dep, new Set());
    }
    depToLassMap.get(dep)!.add(lassPath);
  }
}
