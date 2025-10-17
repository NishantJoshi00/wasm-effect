import { useState, useEffect, useCallback, useRef } from 'react';
import type { DependencyList } from 'react';
import type {
  WasmExports,
  WasmCallback,
  UseWasmReturn,
  UseWasmOptions,
} from './types';
import { WasmExecutionError } from './types';
import { loadWasmModule } from './cache';

/**
 * React hook for seamless WebAssembly integration with SWR-inspired patterns.
 *
 * @template TResult - The type of the result returned by the callback function
 * @template TModule - The type of the WASM module exports (defaults to WasmExports)
 *
 * @param wasmPath - Path or URL to the WASM file
 * @param callback - Function that receives the WASM module and returns a result
 * @param deps - Dependency array (like useEffect). Pass `[]` to execute once on mount
 * @param options - Optional configuration for WASM loading
 *
 * @returns Hook state with data, error, loading states, and execute function
 *
 * @example
 * ```typescript
 * function Component({ input }: { input: number }) {
 *   const { data, isLoading, error } = useWasm(
 *     '/calc.wasm',
 *     (module) => module.add(input, 10),
 *     [input]
 *   );
 *
 *   if (isLoading) return <div>Loading...</div>;
 *   if (error) return <div>Error: {error.message}</div>;
 *   return <div>Result: {data}</div>;
 * }
 * ```
 */
export function useWasm<TResult, TModule extends WasmExports = WasmExports>(
  wasmPath: string,
  callback: WasmCallback<TResult, TModule>,
  deps: DependencyList,
  options?: UseWasmOptions
): UseWasmReturn<TResult, TModule> {
  // State management
  const [module, setModule] = useState<TModule | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<TResult | null>(null);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);

  // Refs for tracking component lifecycle and cancellation
  const isMountedRef = useRef<boolean>(true);
  const moduleRef = useRef<TModule | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Load WASM module on mount
  useEffect(() => {
    isMountedRef.current = true;

    const loadModule = async (): Promise<void> => {
      try {
        setIsLoading(true);
        setError(null);

        const loadedModule = await loadWasmModule<TModule>(
          wasmPath,
          options?.imports
        );

        if (isMountedRef.current) {
          setModule(loadedModule);
          moduleRef.current = loadedModule;
          setIsLoading(false);
        }
      } catch (err) {
        if (isMountedRef.current) {
          setError(err instanceof Error ? err : new Error(String(err)));
          setIsLoading(false);
        }
      }
    };

    void loadModule();

    return () => {
      isMountedRef.current = false;
      // Cancel any in-flight execution on unmount
      if (abortControllerRef.current !== null) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [wasmPath, options?.imports]);

  // Execute callback when module loads or deps change
  useEffect(() => {
    // Don't execute if module isn't loaded yet or if loading failed
    if (moduleRef.current === null || isLoading) {
      return;
    }

    // Cancel any previous execution
    if (abortControllerRef.current !== null) {
      abortControllerRef.current.abort();
    }

    // Create new abort controller for this execution
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const executeCallback = async (): Promise<void> => {
      try {
        setIsExecuting(true);
        setError(null);

        // Check if we should abort before starting
        if (abortController.signal.aborted) {
          return;
        }

        const result = await callback(moduleRef.current as TModule);

        // Only update state if not aborted and component is still mounted
        if (!abortController.signal.aborted && isMountedRef.current) {
          setData(result);
          setIsExecuting(false);
        }
      } catch (err) {
        // Only update error state if not aborted and component is still mounted
        if (!abortController.signal.aborted && isMountedRef.current) {
          const executionError =
            err instanceof Error
              ? new WasmExecutionError(err.message, err)
              : new WasmExecutionError(String(err), err);

          setError(executionError);
          setIsExecuting(false);
        }
      }
    };

    void executeCallback();

    // Cleanup: abort execution if deps change or component unmounts
    return () => {
      abortController.abort();
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, ...deps]);

  // Manual execution function
  const execute = useCallback(async (): Promise<TResult | null> => {
    if (moduleRef.current === null) {
      const err = new Error('WASM module not loaded');
      setError(err);
      return null;
    }

    // Cancel any previous execution
    if (abortControllerRef.current !== null) {
      abortControllerRef.current.abort();
    }

    // Create new abort controller for this execution
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      setIsExecuting(true);
      setError(null);

      // Check if we should abort before starting
      if (abortController.signal.aborted) {
        return null;
      }

      const result = await callback(moduleRef.current);

      // Only update state if not aborted and component is still mounted
      if (!abortController.signal.aborted && isMountedRef.current) {
        setData(result);
        setIsExecuting(false);
      }

      return result;
    } catch (err) {
      // Only update error state if not aborted and component is still mounted
      if (!abortController.signal.aborted && isMountedRef.current) {
        const executionError =
          err instanceof Error
            ? new WasmExecutionError(err.message, err)
            : new WasmExecutionError(String(err), err);

        setError(executionError);
        setIsExecuting(false);
      }

      return null;
    } finally {
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
      }
    }
  }, [callback]);

  return {
    data,
    error,
    isLoading,
    isExecuting,
    isReady: !isLoading && error === null && module !== null,
    module,
    execute,
  };
}
