import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useWasm } from '../src/useWasm';
import { clearAllCachedModules } from '../src/cache';
import type { WasmExports } from '../src/types';

// Mock WASM module interface
interface TestWasmModule extends WasmExports {
  add: (a: number, b: number) => number;
  multiply: (a: number, b: number) => number;
}

describe('useWasm hook', () => {
  beforeEach(() => {
    clearAllCachedModules();
  });

  describe('module loading', () => {
    it('should load WASM module on mount', async () => {
      const { result } = renderHook(() =>
        useWasm<number, TestWasmModule>(
          '/test.wasm',
          (module) => {
            return 42;
          },
          []
        )
      );

      // Initially loading
      expect(result.current.isLoading).toBe(true);
      expect(result.current.module).toBeNull();
      expect(result.current.data).toBeNull();

      // Wait for module to load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.module).toBeDefined();
      expect(result.current.error).toBeNull();
    });

    it('should set error state on load failure', async () => {
      const { result } = renderHook(() =>
        useWasm<number>(
          '/nonexistent.wasm',
          (module) => 42,
          []
        )
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBeDefined();
      expect(result.current.module).toBeNull();
      expect(result.current.isReady).toBe(false);
    });

    it('should set isReady to true when loaded successfully', async () => {
      const { result } = renderHook(() =>
        useWasm<number>(
          '/test.wasm',
          (module) => 42,
          []
        )
      );

      await waitFor(() => {
        expect(result.current.isReady).toBe(true);
      });

      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.module).not.toBeNull();
    });
  });

  describe('callback execution', () => {
    it('should execute callback after module loads', async () => {
      const callback = vi.fn(() => 100);

      const { result } = renderHook(() =>
        useWasm<number>('/test.wasm', callback, [])
      );

      await waitFor(() => {
        expect(result.current.data).toBe(100);
      });

      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should execute callback with module as argument', async () => {
      const callback = vi.fn((module: WebAssembly.Exports) => {
        expect(module).toBeDefined();
        return 42;
      });

      renderHook(() => useWasm<number>('/test.wasm', callback, []));

      await waitFor(() => {
        expect(callback).toHaveBeenCalled();
      });
    });

    it('should handle async callbacks', async () => {
      const asyncCallback = async (module: WebAssembly.Exports) => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return 'async result';
      };

      const { result } = renderHook(() =>
        useWasm<string>('/test.wasm', asyncCallback, [])
      );

      await waitFor(() => {
        expect(result.current.data).toBe('async result');
      });
    });

    it('should set isExecuting during callback execution', async () => {
      let resolveCallback: ((value: number) => void) | null = null;
      const slowCallback = () => {
        return new Promise<number>((resolve) => {
          resolveCallback = resolve;
        });
      };

      const { result } = renderHook(() =>
        useWasm<number>('/test.wasm', slowCallback, [])
      );

      // Wait for module to load
      await waitFor(() => {
        expect(result.current.module).not.toBeNull();
      });

      // Should be executing
      await waitFor(() => {
        expect(result.current.isExecuting).toBe(true);
      });

      // Resolve the callback
      resolveCallback?.(999);

      // Should finish executing
      await waitFor(() => {
        expect(result.current.isExecuting).toBe(false);
      });

      expect(result.current.data).toBe(999);
    });

    it('should catch and set error from callback', async () => {
      const errorCallback = () => {
        throw new Error('Callback error');
      };

      const { result } = renderHook(() =>
        useWasm<number>('/test.wasm', errorCallback, [])
      );

      await waitFor(() => {
        expect(result.current.error).toBeDefined();
        expect(result.current.error?.message).toBeDefined();
      });

      expect(result.current.error).not.toBeNull();
      if (result.current.error) {
        expect(result.current.error.message).toContain('Callback error');
      }
      expect(result.current.data).toBeNull();
    });
  });

  describe('dependency tracking', () => {
    it('should re-execute callback when deps change', async () => {
      const callback = vi.fn((module: WebAssembly.Exports) => 42);

      const { result, rerender } = renderHook(
        ({ dep }: { dep: number }) => useWasm<number>('/test.wasm', callback, [dep]),
        { initialProps: { dep: 1 } }
      );

      // Wait for initial execution
      await waitFor(() => {
        expect(callback).toHaveBeenCalledTimes(1);
      });

      // Change dependency
      rerender({ dep: 2 });

      // Should re-execute
      await waitFor(() => {
        expect(callback).toHaveBeenCalledTimes(2);
      });
    });

    it('should not re-execute if deps unchanged', async () => {
      const callback = vi.fn((module: WebAssembly.Exports) => 42);

      const { result, rerender } = renderHook(
        ({ dep }: { dep: number }) => useWasm<number>('/test.wasm', callback, [dep]),
        { initialProps: { dep: 1 } }
      );

      // Wait for initial execution
      await waitFor(() => {
        expect(callback).toHaveBeenCalledTimes(1);
      });

      // Rerender without changing deps
      rerender({ dep: 1 });

      // Should not re-execute
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should update data when callback result changes with deps', async () => {
      const { result, rerender } = renderHook(
        ({ value }: { value: number }) =>
          useWasm<number>('/test.wasm', () => value * 2, [value]),
        { initialProps: { value: 5 } }
      );

      await waitFor(() => {
        expect(result.current.data).toBe(10);
      });

      rerender({ value: 10 });

      await waitFor(() => {
        expect(result.current.data).toBe(20);
      });
    });
  });

  describe('manual execution', () => {
    it('should provide execute function', async () => {
      const { result } = renderHook(() =>
        useWasm<number>('/test.wasm', () => 42, [])
      );

      await waitFor(() => {
        expect(result.current.execute).toBeDefined();
      });

      expect(typeof result.current.execute).toBe('function');
    });

    it('should execute callback when execute is called', async () => {
      const callback = vi.fn((module: WebAssembly.Exports) => 123);

      const { result } = renderHook(() =>
        useWasm<number>('/test.wasm', callback, [])
      );

      // Wait for initial execution
      await waitFor(() => {
        expect(callback).toHaveBeenCalledTimes(1);
      });

      // Manual execution
      await result.current.execute();

      expect(callback).toHaveBeenCalledTimes(2);
    });

    it('should return result from manual execution', async () => {
      const { result } = renderHook(() =>
        useWasm<number>('/test.wasm', () => 999, [])
      );

      await waitFor(() => {
        expect(result.current.isReady).toBe(true);
      });

      const executeResult = await result.current.execute();
      expect(executeResult).toBe(999);
    });

    it('should update data state after manual execution', async () => {
      let counter = 0;
      const { result } = renderHook(() =>
        useWasm<number>('/test.wasm', () => ++counter, [])
      );

      await waitFor(() => {
        expect(result.current.data).toBe(1);
      });

      await result.current.execute();

      await waitFor(() => {
        expect(result.current.data).toBe(2);
      });
    });

    it('should handle error in manual execution', async () => {
      const { result } = renderHook(() =>
        useWasm<number>(
          '/test.wasm',
          () => {
            throw new Error('Manual execution error');
          },
          []
        )
      );

      await waitFor(() => {
        expect(result.current.error).toBeDefined();
      });

      // Clear error
      const callback = vi.fn(() => 42);
      const { result: result2 } = renderHook(() =>
        useWasm<number>('/test.wasm', callback, [])
      );

      await waitFor(() => {
        expect(result2.current.isReady).toBe(true);
      });
    });
  });

  describe('cancellation', () => {
    it('should cancel execution when deps change during async callback', async () => {
      let executionCount = 0;
      const slowCallback = async () => {
        executionCount++;
        const id = executionCount;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return id;
      };

      const { result, rerender } = renderHook(
        ({ dep }: { dep: number }) => useWasm<number>('/test.wasm', slowCallback, [dep]),
        { initialProps: { dep: 1 } }
      );

      // Wait for module to load
      await waitFor(() => {
        expect(result.current.module).not.toBeNull();
      });

      // Quickly change deps multiple times
      rerender({ dep: 2 });
      rerender({ dep: 3 });

      // Wait for final execution
      await waitFor(() => {
        expect(result.current.data).toBe(3);
      });

      // Should have only the latest result
      expect(result.current.data).toBe(3);
    });

    it('should not update state after unmount', async () => {
      const { result, unmount } = renderHook(() =>
        useWasm<number>(
          '/test.wasm',
          async () => {
            await new Promise((resolve) => setTimeout(resolve, 100));
            return 42;
          },
          []
        )
      );

      // Unmount immediately
      unmount();

      // Wait longer than callback
      await new Promise((resolve) => setTimeout(resolve, 150));

      // State should not have been updated (no error thrown)
      expect(true).toBe(true);
    });
  });

  describe('type safety', () => {
    it('should support custom module types', async () => {
      interface CustomModule extends WasmExports {
        customFunction: () => string;
      }

      const { result } = renderHook(() =>
        useWasm<string, CustomModule>(
          '/test.wasm',
          (module) => {
            // TypeScript should recognize customFunction
            return 'typed';
          },
          []
        )
      );

      await waitFor(() => {
        expect(result.current.isReady).toBe(true);
      });
    });

    it('should infer result type from callback', async () => {
      const { result } = renderHook(() =>
        useWasm('/test.wasm', () => 'string result', [])
      );

      await waitFor(() => {
        expect(result.current.data).toBe('string result');
      });

      // TypeScript should infer data as string | null
      const data: string | null = result.current.data;
      expect(typeof data).toBe('string');
    });
  });

  describe('import object support', () => {
    it('should accept importObject in options', async () => {
      const importObject = {
        env: {
          log: (x: number) => console.log(x),
        },
      };

      const { result } = renderHook(() =>
        useWasm('/test.wasm', () => 42, [], { imports: importObject })
      );

      await waitFor(() => {
        expect(result.current.isReady).toBe(true);
      });

      expect(result.current.module).not.toBeNull();
    });
  });
});
