import { describe, it, expect, beforeEach } from 'vitest';
import {
  getCachedModule,
  setCachedModule,
  hasCachedModule,
  clearCachedModule,
  clearAllCachedModules,
  getCacheSize,
  loadWasmModule,
} from '../src/cache';
import { WasmLoadError } from '../src/types';

describe('cache utilities', () => {
  beforeEach(() => {
    clearAllCachedModules();
  });

  describe('getCachedModule', () => {
    it('should return undefined for non-existent cache entry', () => {
      const result = getCachedModule('/nonexistent.wasm');
      expect(result).toBeUndefined();
    });

    it('should return cached module if it exists', () => {
      const mockModule = { add: () => 42 } as WebAssembly.Exports;
      setCachedModule('/test.wasm', mockModule);

      const result = getCachedModule('/test.wasm');
      expect(result).toBe(mockModule);
    });
  });

  describe('setCachedModule', () => {
    it('should cache a module', () => {
      const mockModule = { multiply: () => 10 } as WebAssembly.Exports;
      setCachedModule('/calc.wasm', mockModule);

      expect(hasCachedModule('/calc.wasm')).toBe(true);
      expect(getCachedModule('/calc.wasm')).toBe(mockModule);
    });

    it('should overwrite existing cache entry', () => {
      const module1 = { version: 1 } as WebAssembly.Exports;
      const module2 = { version: 2 } as WebAssembly.Exports;

      setCachedModule('/test.wasm', module1);
      setCachedModule('/test.wasm', module2);

      expect(getCachedModule('/test.wasm')).toBe(module2);
    });
  });

  describe('hasCachedModule', () => {
    it('should return false for non-existent entry', () => {
      expect(hasCachedModule('/missing.wasm')).toBe(false);
    });

    it('should return true for cached entry', () => {
      const mockModule = {} as WebAssembly.Exports;
      setCachedModule('/exists.wasm', mockModule);

      expect(hasCachedModule('/exists.wasm')).toBe(true);
    });
  });

  describe('clearCachedModule', () => {
    it('should return false if module was not cached', () => {
      const result = clearCachedModule('/nonexistent.wasm');
      expect(result).toBe(false);
    });

    it('should remove module from cache and return true', () => {
      const mockModule = {} as WebAssembly.Exports;
      setCachedModule('/test.wasm', mockModule);

      expect(hasCachedModule('/test.wasm')).toBe(true);

      const result = clearCachedModule('/test.wasm');
      expect(result).toBe(true);
      expect(hasCachedModule('/test.wasm')).toBe(false);
    });
  });

  describe('clearAllCachedModules', () => {
    it('should remove all cached modules', () => {
      const module1 = {} as WebAssembly.Exports;
      const module2 = {} as WebAssembly.Exports;

      setCachedModule('/module1.wasm', module1);
      setCachedModule('/module2.wasm', module2);

      expect(getCacheSize()).toBe(2);

      clearAllCachedModules();

      expect(getCacheSize()).toBe(0);
      expect(hasCachedModule('/module1.wasm')).toBe(false);
      expect(hasCachedModule('/module2.wasm')).toBe(false);
    });
  });

  describe('getCacheSize', () => {
    it('should return 0 for empty cache', () => {
      expect(getCacheSize()).toBe(0);
    });

    it('should return correct count of cached modules', () => {
      const module1 = {} as WebAssembly.Exports;
      const module2 = {} as WebAssembly.Exports;
      const module3 = {} as WebAssembly.Exports;

      setCachedModule('/m1.wasm', module1);
      expect(getCacheSize()).toBe(1);

      setCachedModule('/m2.wasm', module2);
      expect(getCacheSize()).toBe(2);

      setCachedModule('/m3.wasm', module3);
      expect(getCacheSize()).toBe(3);
    });
  });

  describe('loadWasmModule', () => {
    it('should return cached module if available', async () => {
      const mockModule = { cached: true } as WebAssembly.Exports;
      setCachedModule('/cached.wasm', mockModule);

      const result = await loadWasmModule('/cached.wasm');
      expect(result).toBe(mockModule);
    });

    it('should fetch and instantiate WASM module', async () => {
      const module = await loadWasmModule('/test.wasm');
      expect(module).toBeDefined();
      expect(hasCachedModule('/test.wasm')).toBe(true);
    });

    it('should throw WasmLoadError on fetch failure', async () => {
      await expect(loadWasmModule('/nonexistent.wasm')).rejects.toThrow(WasmLoadError);
    });

    it('should cache the loaded module', async () => {
      expect(hasCachedModule('/calculator.wasm')).toBe(false);

      await loadWasmModule('/calculator.wasm');

      expect(hasCachedModule('/calculator.wasm')).toBe(true);
    });

    it('should include path in WasmLoadError', async () => {
      try {
        await loadWasmModule('/fail.wasm');
      } catch (error) {
        expect(error).toBeInstanceOf(WasmLoadError);
        if (error instanceof WasmLoadError) {
          expect(error.path).toBe('/fail.wasm');
        }
      }
    });
  });
});
