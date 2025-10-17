import type { DependencyList } from 'react';

/**
 * WebAssembly module exports interface.
 * This represents the exports from an instantiated WASM module.
 */
export type WasmExports = WebAssembly.Exports;

/**
 * Import object for WebAssembly instantiation.
 * Allows providing JavaScript functions/memory/tables to WASM modules.
 */
export type WasmImports = WebAssembly.Imports;

/**
 * Options for configuring WASM module loading and execution.
 */
export interface UseWasmOptions {
  /**
   * Import object to pass to WebAssembly.instantiate().
   * Used when WASM module declares imports from JavaScript.
   *
   * @example
   * ```typescript
   * {
   *   env: {
   *     log: (x: number) => console.log(x),
   *     memory: new WebAssembly.Memory({ initial: 256 })
   *   }
   * }
   * ```
   */
  readonly imports?: WasmImports;
}

/**
 * State returned by the useWasm hook.
 *
 * @template TResult - The type of the result returned by the callback function
 * @template TModule - The type of the WASM module exports (defaults to WasmExports)
 */
export interface UseWasmReturn<TResult, TModule extends WasmExports = WasmExports> {
  /**
   * The result from the most recent successful callback execution.
   * `null` if callback hasn't executed successfully yet.
   */
  readonly data: TResult | null;

  /**
   * Error from module loading or callback execution.
   * `null` if no error has occurred.
   */
  readonly error: Error | null;

  /**
   * `true` while the WASM module is being fetched and instantiated.
   * `false` once module loading completes (successfully or with error).
   */
  readonly isLoading: boolean;

  /**
   * `true` while the callback function is executing.
   * `false` when no execution is in progress.
   */
  readonly isExecuting: boolean;

  /**
   * `true` when module is loaded, no error occurred, and module is available.
   * Convenient shorthand for `!isLoading && !error && module !== null`.
   */
  readonly isReady: boolean;

  /**
   * The instantiated WASM module exports.
   * `null` if module hasn't loaded yet or loading failed.
   */
  readonly module: TModule | null;

  /**
   * Manually trigger callback execution.
   * Bypasses the dependency array and executes immediately.
   *
   * @returns Promise that resolves with the callback result
   * @throws Never throws - errors are caught and set in the `error` state
   */
  readonly execute: () => Promise<TResult | null>;
}

/**
 * Callback function that receives the WASM module and returns a result.
 * Can be synchronous or asynchronous.
 *
 * @template TResult - The type of the result returned by the callback
 * @template TModule - The type of the WASM module exports
 *
 * @param module - The instantiated WASM module exports
 * @returns The computation result (can be a Promise)
 */
export type WasmCallback<TResult, TModule extends WasmExports = WasmExports> = (
  module: TModule
) => TResult | Promise<TResult>;

/**
 * Parameters for the useWasm hook.
 *
 * @template TResult - The type of the result returned by the callback
 * @template TModule - The type of the WASM module exports
 */
export interface UseWasmParams<TResult, TModule extends WasmExports = WasmExports> {
  /**
   * Path or URL to the WASM file.
   * Used as the cache key for module loading.
   *
   * @example
   * - Relative: '/module.wasm'
   * - Absolute: 'https://cdn.example.com/module.wasm'
   */
  readonly wasmPath: string;

  /**
   * Callback function that receives the loaded WASM module.
   * Called automatically after module loads and when dependencies change.
   */
  readonly callback: WasmCallback<TResult, TModule>;

  /**
   * Dependency array (like useEffect).
   * Callback re-executes when any dependency changes.
   * Pass empty array `[]` to execute only once on mount.
   */
  readonly deps: DependencyList;

  /**
   * Optional configuration for WASM loading.
   */
  readonly options?: UseWasmOptions;
}

/**
 * Internal structure for cached WASM modules.
 */
export interface CachedWasmModule<TModule extends WasmExports = WasmExports> {
  /**
   * The instantiated WASM module exports.
   */
  readonly module: TModule;

  /**
   * Timestamp when the module was cached.
   */
  readonly timestamp: number;
}

/**
 * Error thrown when WASM module loading fails.
 */
export class WasmLoadError extends Error {
  constructor(
    message: string,
    public readonly path: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'WasmLoadError';

    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if ('captureStackTrace' in Error) {
      (Error as { captureStackTrace(target: object, constructor: Function): void }).captureStackTrace(this, WasmLoadError);
    }
  }
}

/**
 * Error thrown when callback execution fails.
 */
export class WasmExecutionError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'WasmExecutionError';

    if ('captureStackTrace' in Error) {
      (Error as { captureStackTrace(target: object, constructor: Function): void }).captureStackTrace(this, WasmExecutionError);
    }
  }
}
