/**
 * wasm-effect - SWR-inspired React hooks for WebAssembly
 *
 * Make WebAssembly feel native to React with automatic dependency tracking,
 * caching, and SWR-style patterns for reactive WASM computation.
 *
 * @packageDocumentation
 */

// Main hook
export { useWasm } from './useWasm';

// Cache utilities
export {
  getCachedModule,
  setCachedModule,
  hasCachedModule,
  clearCachedModule,
  clearAllCachedModules,
  getCacheSize,
} from './cache';

// Types
export type {
  WasmExports,
  WasmImports,
  UseWasmOptions,
  UseWasmReturn,
  WasmCallback,
  UseWasmParams,
  CachedWasmModule,
} from './types';

// Error classes
export { WasmLoadError, WasmExecutionError } from './types';
