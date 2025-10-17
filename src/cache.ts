import type { WasmExports, CachedWasmModule, WasmImports } from './types';
import { WasmLoadError } from './types';

/**
 * Global cache for loaded WASM modules.
 * Key: wasmPath string
 * Value: CachedWasmModule containing the module and timestamp
 */
const moduleCache = new Map<string, CachedWasmModule<WasmExports>>();

/**
 * Retrieves a cached WASM module if available.
 *
 * @param wasmPath - Path to the WASM file (cache key)
 * @returns The cached module or undefined if not cached
 */
export function getCachedModule<TModule extends WasmExports = WasmExports>(
  wasmPath: string
): TModule | undefined {
  const cached = moduleCache.get(wasmPath);
  return cached?.module as TModule | undefined;
}

/**
 * Stores a WASM module in the cache.
 *
 * @param wasmPath - Path to the WASM file (cache key)
 * @param module - The instantiated WASM module to cache
 */
export function setCachedModule<TModule extends WasmExports = WasmExports>(
  wasmPath: string,
  module: TModule
): void {
  moduleCache.set(wasmPath, {
    module,
    timestamp: Date.now(),
  });
}

/**
 * Checks if a WASM module is cached.
 *
 * @param wasmPath - Path to the WASM file
 * @returns true if module is in cache
 */
export function hasCachedModule(wasmPath: string): boolean {
  return moduleCache.has(wasmPath);
}

/**
 * Clears a specific module from the cache.
 *
 * @param wasmPath - Path to the WASM file to remove
 * @returns true if module was cached and removed
 */
export function clearCachedModule(wasmPath: string): boolean {
  return moduleCache.delete(wasmPath);
}

/**
 * Clears all cached WASM modules.
 */
export function clearAllCachedModules(): void {
  moduleCache.clear();
}

/**
 * Gets the number of cached modules.
 *
 * @returns Count of cached modules
 */
export function getCacheSize(): number {
  return moduleCache.size;
}

/**
 * Loads and instantiates a WASM module.
 * Checks cache first, fetches and instantiates if not cached.
 *
 * @param wasmPath - Path or URL to the WASM file
 * @param imports - Optional import object for WASM instantiation
 * @returns Promise resolving to the instantiated module exports
 * @throws WasmLoadError if loading or instantiation fails
 */
export async function loadWasmModule<TModule extends WasmExports = WasmExports>(
  wasmPath: string,
  imports?: WasmImports
): Promise<TModule> {
  // Check cache first
  const cached = getCachedModule<TModule>(wasmPath);
  if (cached !== undefined) {
    return cached;
  }

  try {
    // Fetch the WASM file
    const response = await fetch(wasmPath);

    if (!response.ok) {
      throw new WasmLoadError(
        `Failed to fetch WASM module: ${response.status} ${response.statusText}`,
        wasmPath
      );
    }

    // Get array buffer
    const buffer = await response.arrayBuffer();

    // Instantiate WASM module
    const result = await WebAssembly.instantiate(buffer, imports);

    // Extract exports (type-cast for generic support)
    const module = result.instance.exports as TModule;

    // Cache the module
    setCachedModule(wasmPath, module);

    return module;
  } catch (error) {
    // If it's already a WasmLoadError, rethrow it
    if (error instanceof WasmLoadError) {
      throw error;
    }

    // Wrap other errors
    throw new WasmLoadError(
      `Failed to load WASM module: ${error instanceof Error ? error.message : String(error)}`,
      wasmPath,
      error
    );
  }
}
