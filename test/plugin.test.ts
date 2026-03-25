/**
 * Unit tests for vite-plugin-lass
 *
 * Story 2.6: Module Graph Integration
 *
 * The plugin transforms .lass files to JS modules that participate in Vite's
 * module graph, enabling shared mutable state between JavaScript and Lass files.
 *
 * Architecture:
 * 1. resolveId: './file.lass' -> '/abs/path/file.lass' (actual file path)
 *    Also resolves CSS virtual module requests (.lass.css)
 * 2. transform: .lass file -> JS module with CSS import injected
 *    - Preserves preamble imports for module graph participation
 *    - Injects CSS virtual module import
 * 3. load: CSS virtual module (.lass.css) -> execute JS -> return CSS string
 *
 * This enables module graph integration: preamble imports participate in Vite's
 * real module graph, so mutations persist across module boundaries.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { lass } from '../src/index.js';
import type { Plugin, ResolvedConfig } from 'vite';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Helper to get resolveId function with proper typing
function getResolveId(plugin: Plugin) {
  return plugin.resolveId as (
    source: string,
    importer: string | undefined
  ) => string | null;
}

// Helper to get transform function with proper typing
function getTransform(plugin: Plugin) {
  const transformFn = plugin.transform as (
    code: string,
    id: string
  ) => Promise<{ code: string; map: null } | null>;
  const mockContext = {
    addWatchFile: vi.fn(),
  };
  return transformFn.bind(mockContext) as (
    code: string,
    id: string
  ) => Promise<{ code: string; map: null } | null>;
}

// Helper to get load function with proper typing
// Binds to a mock context with addWatchFile
function getLoad(plugin: Plugin) {
  const loadFn = plugin.load as (id: string) => Promise<string | null>;
  const mockContext = {
    addWatchFile: vi.fn(),
  };
  return loadFn.bind(mockContext) as (id: string) => Promise<string | null>;
}

// Helper to get configResolved function
function getConfigResolved(plugin: Plugin) {
  return plugin.configResolved as (config: ResolvedConfig) => void;
}

// Helper to generate CSS virtual module ID from a .lass file path
function getCssVirtualId(lassPath: string): string {
  // Replace .lass extension with .lass.css for the virtual CSS module
  return lassPath.slice(0, -5) + '.lass.css';
}

describe('vite-plugin-lass', () => {
  let testDir: string;

  beforeEach(async () => {
    // Create a temporary test directory with unique name to avoid collisions
    testDir = join(tmpdir(), `lass-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    // Clean up
    await rm(testDir, { recursive: true, force: true });
  });

  describe('plugin configuration', () => {
    it('should have correct plugin name', () => {
      const plugin = lass();
      expect(plugin.name).toBe('vite-plugin-lass');
    });

    it('should enforce pre processing order', () => {
      const plugin = lass();
      expect(plugin.enforce).toBe('pre');
    });
  });

  describe('resolveId', () => {
    it('should ignore non-.lass files', () => {
      const plugin = lass();
      const resolveId = getResolveId(plugin);

      expect(resolveId('style.css', undefined)).toBeNull();
      expect(resolveId('app.ts', undefined)).toBeNull();
      expect(resolveId('theme.scss', undefined)).toBeNull();
    });

    it('should resolve .lass files to normalized absolute paths', () => {
      const plugin = lass();
      const configResolved = getConfigResolved(plugin);
      const resolveId = getResolveId(plugin);

      // Configure with a root directory
      configResolved({ root: '/project' } as ResolvedConfig);

      const result = resolveId('./theme.lass', '/project/src/main.ts');

      // Should return normalized absolute path (for transform to handle)
      expect(result).toBe('/project/src/theme.lass');
    });

    it('should resolve absolute .lass paths', () => {
      const plugin = lass();
      const configResolved = getConfigResolved(plugin);
      const resolveId = getResolveId(plugin);

      configResolved({ root: '/project' } as ResolvedConfig);

      const result = resolveId('/absolute/path/theme.lass', '/project/src/main.ts');

      expect(result).toBe('/absolute/path/theme.lass');
    });

    it('should return virtual .module.css for CSS Modules', () => {
      const plugin = lass();
      const configResolved = getConfigResolved(plugin);
      const resolveId = getResolveId(plugin);

      configResolved({ root: '/project' } as ResolvedConfig);

      const result = resolveId('./styles.module.lass', '/project/src/main.ts');

      // For CSS Modules, return virtual .module.css so Vite handles it
      expect(result).toBe('\0/project/src/styles.module.css');
    });

    it('should resolve .lass files without importer using config root', () => {
      const plugin = lass();
      const configResolved = getConfigResolved(plugin);
      const resolveId = getResolveId(plugin);

      configResolved({ root: '/project' } as ResolvedConfig);

      // No importer - should use config.root
      const result = resolveId('theme.lass', undefined);

      expect(result).toBe('/project/theme.lass');
    });

    it('should resolve .lass files without importer or config using cwd fallback', () => {
      const plugin = lass();
      const resolveId = getResolveId(plugin);

      // No configResolved called, no importer - should use process.cwd()
      const result = resolveId('fallback.lass', undefined);

      // Should resolve relative to cwd
      expect(result).toContain('fallback.lass');
      expect(result).not.toContain('undefined');
    });

    it('should resolve CSS virtual module requests', () => {
      const plugin = lass();
      const resolveId = getResolveId(plugin);

      const result = resolveId('/path/to/file.lass.css', undefined);

      // CSS virtual module should resolve to itself
      expect(result).toBe('/path/to/file.lass.css');
    });
  });

  describe('transform (Story 2.6: Module Graph Integration)', () => {
    it('should return JS module code for .lass files', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      // Create a test .lass file
      const lassFile = join(testDir, 'graph.lass');
      await writeFile(lassFile, `.box { color: blue; }`);

      const result = await transform('', lassFile);

      // Should return JS module code, not raw CSS
      expect(result).not.toBeNull();
      expect(result!.code).toContain('export default');
    });

    it('should inject CSS virtual module import', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      const lassFile = join(testDir, 'inject.lass');
      await writeFile(lassFile, `.test { margin: 0; }`);

      const result = await transform('', lassFile);

      // Should have CSS virtual module import (.lass.css suffix triggers Vite's CSS pipeline)
      expect(result!.code).toContain('.lass.css');
      expect(result!.code).toMatch(/^import ['"].*\.lass\.css['"]/);
    });

    it('should preserve preamble imports for module graph participation', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      const lassFile = join(testDir, 'imports.lass');
      await writeFile(
        lassFile,
        `---
import { ref } from './shared.js'
ref.value = 'updated'
---
.box { color: red; }`
      );

      const result = await transform('', lassFile);

      // Preamble imports should be preserved in the output JS
      // This is what enables module graph participation
      expect(result!.code).toContain("import { ref } from './shared.js'");
    });

    it('should ignore non-.lass files', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      const result = await transform('body { color: red; }', '/path/to/style.css');

      expect(result).toBeNull();
    });

    it('should handle CSS-only files (no preamble)', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      const lassFile = join(testDir, 'css-only.lass');
      await writeFile(lassFile, `.simple { padding: 1rem; }`);

      const result = await transform('', lassFile);

      expect(result).not.toBeNull();
      expect(result!.code).toContain('export default');
      expect(result!.code).toContain('.lass.css');
    });
  });

  describe('load (CSS virtual module)', () => {
    it('should return raw CSS for CSS virtual module requests', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      // Create a test .lass file
      const lassFile = join(testDir, 'theme.lass');
      await writeFile(lassFile, '.body { color: blue; }');

      // CSS virtual module ID format
      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // Should return raw CSS
      expect(result).toBe('.body { color: blue; }');
    });

    it('should execute preamble and return CSS for two-zone files', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      // Create a test .lass file with preamble
      const lassFile = join(testDir, 'preamble.lass');
      await writeFile(lassFile, `---
const color = "blue"
---
.body { color: red; }`);

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // Should return only the CSS zone (preamble executed server-side)
      expect(result).toBe('.body { color: red; }');
    });

    it('should execute preamble side effects server-side', async () => {
      const plugin = lass();
      const load = getLoad(plugin);
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      // Create a test .lass file with console.log in preamble
      const lassFile = join(testDir, 'sideeffect.lass');
      await writeFile(lassFile, `---
console.log("preamble executed")
---
.test { color: green; }`);

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // Preamble side effect should have run
      expect(consoleSpy).toHaveBeenCalledWith('preamble executed');
      // Should return CSS
      expect(result).toBe('.test { color: green; }');

      consoleSpy.mockRestore();
    });

    it('should handle special characters in CSS', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      // Test backslashes (common in CSS content)
      const cssWithSpecials = '.icon::before { content: "\\2605"; }';

      const lassFile = join(testDir, 'icons.lass');
      await writeFile(lassFile, cssWithSpecials);

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // Should preserve special characters
      expect(result).toBe('.icon::before { content: "\\2605"; }');
    });

    it('should handle empty preamble', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'empty-preamble.lass');
      await writeFile(lassFile, `---
---
.test { margin: 0; }`);

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      expect(result).toBe('.test { margin: 0; }');
    });

    it('should handle CSS-only files (no preamble)', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'css-only.lass');
      await writeFile(lassFile, `.simple { padding: 1rem; }`);

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      expect(result).toBe('.simple { padding: 1rem; }');
    });

    it('should ignore non-CSS-virtual modules', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const result = await load('/path/to/style.css');

      expect(result).toBeNull();
    });
  });

  describe('expression interpolation (Story 2.3)', () => {
    it('should evaluate {{ expr }} expressions in CSS', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'expressions.lass');
      await writeFile(
        lassFile,
        `---
const color = "blue"
---
.box { color: {{ color }}; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // {{ color }} should be evaluated to "blue"
      expect(result).toBe('.box { color: blue; }');
    });

    it('should evaluate arithmetic expressions', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'arithmetic.lass');
      await writeFile(
        lassFile,
        `---
const gap = 23
---
.box { padding: {{ gap * 2 }}px; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      expect(result).toBe('.box { padding: 46px; }');
    });

    it('should evaluate ternary expressions', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'ternary.lass');
      await writeFile(
        lassFile,
        `---
const darkMode = true
---
body { background: {{ darkMode ? '#1a1a1a' : '#ffffff' }}; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      expect(result).toBe("body { background: #1a1a1a; }");
    });

    it('should evaluate function calls', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'function.lass');
      await writeFile(
        lassFile,
        `---
function px(n) { return n + 'px' }
---
.box { margin: {{ px(16) }}; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      expect(result).toBe('.box { margin: 16px; }');
    });

    it('should handle multiple expressions in one declaration', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'multiple.lass');
      await writeFile(
        lassFile,
        `---
const top = 10
const right = 20
---
.box { margin: {{ top }}px {{ right }}px; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      expect(result).toBe('.box { margin: 10px 20px; }');
    });

    it('should handle expression in selector position', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'selector.lass');
      await writeFile(
        lassFile,
        `---
const tag = 'article'
---
{{ tag }} { display: block; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      expect(result).toBe('article { display: block; }');
    });

    it('should handle nested object access in expressions', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'nested.lass');
      await writeFile(
        lassFile,
        `---
const theme = { colors: { primary: '#3b82f6' } }
---
.button { background: {{ theme.colors.primary }}; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      expect(result).toBe('.button { background: #3b82f6; }');
    });

    it('should process {{ }} inside strings (Story 2.5: universal processing)', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'string-content.lass');
      // Story 2.5: {{ }} IS now processed inside strings
      await writeFile(
        lassFile,
        `---
const name = "world"
---
.greeting { content: "Hello {{ name }}!"; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // {{ }} inside strings IS processed per Story 2.5
      expect(result).toBe('.greeting { content: "Hello world!"; }');
    });
  });

  describe('array auto-join (Story 2.4)', () => {
    it('should auto-join arrays with space separator', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'array-map.lass');
      await writeFile(
        lassFile,
        `---
const colors = [{name: "primary", value: "blue"}, {name: "secondary", value: "red"}]
---
:root {
  {{ colors.map(c => \`--\${c.name}: \${c.value};\`) }}
}`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // Arrays should be joined with space separator
      expect(result).toBe(`:root {
  --primary: blue; --secondary: red;
}`);
    });

    it('should handle null returning empty string', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'null-value.lass');
      await writeFile(
        lassFile,
        `---
const value = null
---
.box {
  color: red{{ value }};
}`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // null should produce empty string
      expect(result).toBe(`.box {
  color: red;
}`);
    });

    it('should handle undefined returning empty string', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'undefined-value.lass');
      await writeFile(
        lassFile,
        `---
const value = undefined
---
.box {
  color: blue{{ value }};
}`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // undefined should produce empty string
      expect(result).toBe(`.box {
  color: blue;
}`);
    });
  });

  describe('error handling', () => {
    it('should throw descriptive error when file does not exist', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const cssVirtualId = '/nonexistent/path/missing.lass.css';

      await expect(load(cssVirtualId)).rejects.toThrow('[vite-plugin-lass] Failed to load CSS');
    });

    it('should throw descriptive error in transform when file does not exist', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      await expect(transform('', '/nonexistent/path/missing.lass')).rejects.toThrow(
        '[vite-plugin-lass] Failed to transform'
      );
    });
  });

  describe('verbose logging', () => {
    let consoleSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
      consoleSpy.mockRestore();
    });

    it('should not log when verbose is false (default)', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      const lassFile = join(testDir, 'theme.lass');
      await writeFile(lassFile, '.body { color: blue; }');

      await transform('', lassFile);

      expect(consoleSpy).not.toHaveBeenCalled();
    });

    it('should log when verbose is true', async () => {
      const plugin = lass({ verbose: true });
      const transform = getTransform(plugin);

      const lassFile = join(testDir, 'theme.lass');
      await writeFile(lassFile, '.body { color: blue; }');

      await transform('', lassFile);

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('[lass]'));
    });

    it('should log when loading CSS in verbose mode', async () => {
      const plugin = lass({ verbose: true });
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'verbose.lass');
      await writeFile(lassFile, '.test { color: red; }');

      const cssVirtualId = getCssVirtualId(lassFile);
      await load(cssVirtualId);

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('[lass] loading CSS'));
    });
  });

  describe('CSS Modules (.module.lass)', () => {
    it('should resolve .module.lass to virtual CSS Modules ID', () => {
      const plugin = lass();
      const configResolved = getConfigResolved(plugin);
      const resolveId = getResolveId(plugin);

      configResolved({ root: '/project' } as ResolvedConfig);

      const result = resolveId('./styles.module.lass', '/project/src/App.tsx');

      // Should return virtual .module.css for Vite's CSS Modules handling
      expect(result).toBe('\0/project/src/styles.module.css');
    });

    it('should load CSS from CSS Modules virtual module', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'component.module.lass');
      await writeFile(lassFile, '.container { display: flex; }');

      // CSS Modules virtual ID format: \0/path/to/file.module.css
      const virtualId = '\0' + lassFile.slice(0, -12) + '.module.css';
      const result = await load(virtualId);

      // Should return raw CSS (Vite then processes it as CSS Modules)
      expect(result).toBe('.container { display: flex; }');
    });

    it('should NOT transform .module.lass files (they go through load path)', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      const lassFile = join(testDir, 'skip.module.lass');
      await writeFile(lassFile, '.skip { color: green; }');

      const result = await transform('', lassFile);

      // .module.lass files should be skipped by transform
      expect(result).toBeNull();
    });

    it('should handle .module.lass with preamble', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      const lassFile = join(testDir, 'themed.module.lass');
      await writeFile(
        lassFile,
        `---
const color = 'blue'
---
.button { background: {{ color }}; }`
      );

      const virtualId = '\0' + lassFile.slice(0, -12) + '.module.css';
      const result = await load(virtualId);

      expect(result).toBe('.button { background: blue; }');
    });
  });

  describe('HMR handling', () => {
    // Helper to create mock server
    function createMockServer() {
      const mockModules = new Map<string, { id: string }>();
      return {
        moduleGraph: {
          getModuleById: vi.fn((id: string) => mockModules.get(id)),
          invalidateModule: vi.fn(),
        },
        _mockModules: mockModules, // For test setup
      };
    }

    // Helper to get handleHotUpdate function
    function getHandleHotUpdate(plugin: Plugin) {
      return plugin.handleHotUpdate as unknown as (ctx: {
        file: string;
        server: ReturnType<typeof createMockServer>;
      }) => void | { id: string }[];
    }

    it('should have handleHotUpdate hook', () => {
      const plugin = lass();
      expect(plugin.handleHotUpdate).toBeDefined();
    });

    it('should invalidate .lass JS module when .lass file changes', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);
      const handleHotUpdate = getHandleHotUpdate(plugin);
      const mockServer = createMockServer();

      // First, transform a .lass file to register it for HMR
      const lassFile = join(testDir, 'hmr.lass');
      await writeFile(lassFile, '.hmr { color: red; }');
      await transform('', lassFile);

      // Add mock module to server
      const jsMod = { id: lassFile };
      mockServer._mockModules.set(lassFile, jsMod);

      // Simulate file change
      const result = handleHotUpdate({ file: lassFile, server: mockServer });

      // Should have called getModuleById
      expect(mockServer.moduleGraph.getModuleById).toHaveBeenCalledWith(lassFile);
      // Should return affected modules
      expect(result).toEqual([jsMod]);
    });

    it('should invalidate CSS virtual module when .lass file changes', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);
      const handleHotUpdate = getHandleHotUpdate(plugin);
      const mockServer = createMockServer();

      // Transform a .lass file
      const lassFile = join(testDir, 'css-hmr.lass');
      await writeFile(lassFile, '.css-hmr { color: blue; }');
      await transform('', lassFile);

      // Add mock modules (both JS and CSS virtual)
      const jsMod = { id: lassFile };
      const cssVirtualId = lassFile.slice(0, -5) + '.lass.css';
      const cssMod = { id: cssVirtualId };
      mockServer._mockModules.set(lassFile, jsMod);
      mockServer._mockModules.set(cssVirtualId, cssMod);

      // Simulate file change
      const result = handleHotUpdate({ file: lassFile, server: mockServer });

      // Should invalidate both modules
      expect(mockServer.moduleGraph.invalidateModule).toHaveBeenCalledWith(jsMod);
      expect(mockServer.moduleGraph.invalidateModule).toHaveBeenCalledWith(cssMod);
      expect(result).toEqual([jsMod, cssMod]);
    });

    it('should return undefined when no modules are affected', () => {
      const plugin = lass();
      const handleHotUpdate = getHandleHotUpdate(plugin);
      const mockServer = createMockServer();

      // Simulate change to unrelated file
      const result = handleHotUpdate({ file: '/path/to/other.ts', server: mockServer });

      // Should return undefined (let Vite handle it)
      expect(result).toBeUndefined();
    });

    it('should invalidate .lass files when dependency changes', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);
      const handleHotUpdate = getHandleHotUpdate(plugin);
      const mockServer = createMockServer();

      // Create a dependency file
      const depFile = join(testDir, 'tokens.json');
      await writeFile(depFile, '{ "color": "blue" }');

      // Create a .lass file that imports the dependency
      const lassFile = join(testDir, 'using-dep.lass');
      await writeFile(
        lassFile,
        `---
import tokens from './tokens.json' with { type: 'json' }
---
.box { color: {{ tokens.color }}; }`
      );

      // Transform to register the dependency relationship
      await transform('', lassFile);

      // Add mock modules
      const jsMod = { id: lassFile };
      const cssVirtualId = lassFile.slice(0, -5) + '.lass.css';
      const cssMod = { id: cssVirtualId };
      mockServer._mockModules.set(lassFile, jsMod);
      mockServer._mockModules.set(cssVirtualId, cssMod);

      // Simulate dependency file change
      const result = handleHotUpdate({ file: depFile, server: mockServer });

      // Should invalidate the .lass file that depends on it
      expect(mockServer.moduleGraph.invalidateModule).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should log HMR events when verbose is true', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const plugin = lass({ verbose: true });
      const transform = getTransform(plugin);
      const handleHotUpdate = getHandleHotUpdate(plugin);
      const mockServer = createMockServer();

      // Transform a .lass file
      const lassFile = join(testDir, 'verbose-hmr.lass');
      await writeFile(lassFile, '.verbose { color: green; }');
      await transform('', lassFile);

      // Add mock module
      const jsMod = { id: lassFile };
      mockServer._mockModules.set(lassFile, jsMod);

      // Simulate file change
      handleHotUpdate({ file: lassFile, server: mockServer });

      // Should log HMR event
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('[lass] HMR update:'));

      consoleSpy.mockRestore();
    });

    it('should log dependency HMR events when verbose is true', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const plugin = lass({ verbose: true });
      const transform = getTransform(plugin);
      const handleHotUpdate = getHandleHotUpdate(plugin);
      const mockServer = createMockServer();

      // Create dependency
      const depFile = join(testDir, 'dep-tokens.json');
      await writeFile(depFile, '{ "size": "16px" }');

      // Create .lass file using dependency
      const lassFile = join(testDir, 'dep-hmr.lass');
      await writeFile(
        lassFile,
        `---
import t from './dep-tokens.json' with { type: 'json' }
---
.box { font-size: {{ t.size }}; }`
      );
      await transform('', lassFile);

      // Add mock modules
      const jsMod = { id: lassFile };
      mockServer._mockModules.set(lassFile, jsMod);

      // Clear previous logs from transform
      consoleSpy.mockClear();

      // Simulate dependency change
      handleHotUpdate({ file: depFile, server: mockServer });

      // Should log dependency HMR event
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[lass] HMR update (dep changed):')
      );

      consoleSpy.mockRestore();
    });
  });

  describe('preamble imports for module graph participation', () => {
    it('should preserve JSON imports with assertion', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      // Create token file
      const tokenFile = join(testDir, 'tokens.json');
      await writeFile(tokenFile, '{ "primary": "#3b82f6" }');

      const lassFile = join(testDir, 'with-json.lass');
      await writeFile(
        lassFile,
        `---
import tokens from './tokens.json' with { type: 'json' }
---
.btn { background: {{ tokens.primary }}; }`
      );

      const result = await transform('', lassFile);

      // JSON import with assertion should be preserved
      expect(result!.code).toContain("import tokens from './tokens.json'");
      expect(result!.code).toContain("with { type: 'json' }");
    });

    it('should preserve multiple imports', async () => {
      const plugin = lass();
      const transform = getTransform(plugin);

      const lassFile = join(testDir, 'multi-import.lass');
      await writeFile(
        lassFile,
        `---
import { colors } from './theme.js'
import { spacing } from './layout.js'
---
.box { color: {{ colors.primary }}; padding: {{ spacing.md }}; }`
      );

      const result = await transform('', lassFile);

      // All imports should be preserved
      expect(result!.code).toContain("import { colors } from './theme.js'");
      expect(result!.code).toContain("import { spacing } from './layout.js'");
    });

    it('should load CSS with JSON imports executed server-side', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      // Create token file
      const tokenFile = join(testDir, 'theme-tokens.json');
      await writeFile(tokenFile, '{ "color": "purple" }');

      const lassFile = join(testDir, 'json-import.lass');
      await writeFile(
        lassFile,
        `---
import tokens from './theme-tokens.json' with { type: 'json' }
---
.box { color: {{ tokens.color }}; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // JSON import should be executed and value interpolated
      expect(result).toBe('.box { color: purple; }');
    });

    it('should auto-add import assertion for JSON files without explicit assertion', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      // Create token file
      const tokenFile = join(testDir, 'auto-assert.json');
      await writeFile(tokenFile, '{ "size": "16px" }');

      const lassFile = join(testDir, 'auto-assert.lass');
      // Note: No "with { type: 'json' }" assertion - plugin should add it
      await writeFile(
        lassFile,
        `---
import data from './auto-assert.json'
---
.text { font-size: {{ data.size }}; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // Should work because plugin auto-adds JSON assertion
      expect(result).toBe('.text { font-size: 16px; }');
    });

    it('should preserve existing import assertions when rewriting', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      // Create token file
      const tokenFile = join(testDir, 'explicit-assert.json');
      await writeFile(tokenFile, '{ "gap": "8px" }');

      const lassFile = join(testDir, 'explicit-assert.lass');
      // Explicit assertion should be preserved
      await writeFile(
        lassFile,
        `---
import data from './explicit-assert.json' with { type: 'json' }
---
.gap { margin: {{ data.gap }}; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // Should execute successfully with preserved assertion
      expect(result).toBe('.gap { margin: 8px; }');
    });

    it('should handle JS imports during CSS loading', async () => {
      const plugin = lass();
      const load = getLoad(plugin);

      // Create a JS module that exports a value
      const jsFile = join(testDir, 'constants.mjs');
      await writeFile(jsFile, 'export const PRIMARY = "red";');

      const lassFile = join(testDir, 'js-import.lass');
      await writeFile(
        lassFile,
        `---
import { PRIMARY } from './constants.mjs'
---
.primary { color: {{ PRIMARY }}; }`
      );

      const cssVirtualId = getCssVirtualId(lassFile);
      const result = await load(cssVirtualId);

      // JS import should be resolved and value interpolated
      expect(result).toBe('.primary { color: red; }');
    });
  });
});

describe('TypeScript mode configuration', () => {
  it('defaults to TypeScript mode (useJS: false)', () => {
    const plugin = lass();
    expect(plugin.name).toBe('vite-plugin-lass');
    // configResolved hook should exist (tsconfig detection happens there)
    expect(plugin.configResolved).toBeDefined();
  });

  it('accepts useJS: true for JavaScript mode', () => {
    const plugin = lass({ useJS: true });
    expect(plugin.name).toBe('vite-plugin-lass');
    expect(plugin.configResolved).toBeDefined();
  });

  it('accepts useJS: false for explicit TypeScript mode', () => {
    const plugin = lass({ useJS: false });
    expect(plugin.name).toBe('vite-plugin-lass');
    expect(plugin.configResolved).toBeDefined();
  });

  it('accepts verbose option alongside useJS option', () => {
    const plugin = lass({ verbose: true, useJS: true });
    expect(plugin.name).toBe('vite-plugin-lass');
    expect(plugin.configResolved).toBeDefined();
  });

  it('configResolved hook runs tsconfig detection with project root', () => {
    const plugin = lass({ verbose: false });
    // Simulate Vite calling configResolved with a resolved config
    const mockConfig = { root: process.cwd() } as any;
    expect(() => {
      (plugin.configResolved as Function)(mockConfig);
    }).not.toThrow();
  });
});
