# wasm-effect

> SWR-inspired React hooks for WebAssembly - Make WASM feel native to React

`wasm-effect` is a React hooks library that provides seamless WebAssembly integration with automatic dependency tracking, caching, and SWR-style patterns for reactive WASM computation.

## Features

- **SWR-Inspired API** - Familiar patterns for React developers
- **Automatic Dependency Tracking** - Re-execute WASM calls when dependencies change
- **Built-in Caching** - Intelligent module caching to avoid redundant loads
- **Type-Safe** - Full TypeScript support with strict typing
- **Automatic Cancellation** - Prevents race conditions and memory leaks
- **Error Handling** - Comprehensive error states for loading and execution
- **Zero Dependencies** - Only requires React as a peer dependency

## Why wasm-effect?

Existing WebAssembly libraries for React only handle module loading. **wasm-effect is the first library to provide reactive WASM computation**, not just loading. It brings WebAssembly into the React paradigm with:

- Callback pattern with WASM module passed as argument
- Dependency arrays for automatic re-execution
- Result caching and deduplication
- SWR-inspired patterns for compute operations

## Installation

```bash
npm install wasm-effect
```

```bash
yarn add wasm-effect
```

```bash
pnpm add wasm-effect
```

## Quick Start

```tsx
import { useWasm } from 'wasm-effect';

function Calculator({ a, b }: { a: number; b: number }) {
  const { data, isLoading, error } = useWasm(
    '/calculator.wasm',
    (module) => module.add(a, b),
    [a, b]
  );

  if (isLoading) return <div>Loading WASM module...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return <div>Result: {data}</div>;
}
```

## API Reference

### `useWasm`

The main hook for WebAssembly integration.

```typescript
function useWasm<TResult, TModule extends WasmExports = WasmExports>(
  wasmPath: string,
  callback: (module: TModule) => TResult | Promise<TResult>,
  deps: DependencyList,
  options?: UseWasmOptions
): UseWasmReturn<TResult, TModule>
```

#### Parameters

**`wasmPath`** (required): `string`
- Path or URL to the WASM file
- Used as cache key for module loading
- Examples: `/module.wasm`, `https://cdn.example.com/module.wasm`

**`callback`** (required): `(module: TModule) => TResult | Promise<TResult>`
- Function that receives the loaded WASM module
- Called automatically after module loads and when dependencies change
- Can be synchronous or asynchronous

**`deps`** (required): `DependencyList`
- Dependency array, similar to `useEffect`
- Callback re-executes when any dependency changes
- Pass empty array `[]` to execute only once on mount

**`options`** (optional): `UseWasmOptions`
- `imports`: Optional import object for WebAssembly instantiation

#### Return Value

```typescript
interface UseWasmReturn<TResult, TModule> {
  data: TResult | null;           // Result from callback execution
  error: Error | null;            // Error from loading or execution
  isLoading: boolean;             // True while WASM module is loading
  isExecuting: boolean;           // True while callback is executing
  isReady: boolean;               // True when module is loaded and ready
  module: TModule | null;         // Direct access to WASM module
  execute: () => Promise<TResult | null>; // Manual execution function
}
```

## Usage Examples

### Basic Usage

```tsx
import { useWasm } from 'wasm-effect';

function Component({ input }: { input: number }) {
  const { data, isLoading, error } = useWasm(
    '/processor.wasm',
    (module) => module.process(input),
    [input]
  );

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return <div>Result: {data}</div>;
}
```

### Execute Once on Mount

```tsx
function Initializer() {
  const { data, isReady } = useWasm(
    '/init.wasm',
    (module) => module.initialize(),
    [] // Empty deps = execute once
  );

  return <div>Status: {isReady ? 'Ready' : 'Initializing...'}</div>;
}
```

### Multiple Dependencies

```tsx
function Calculator({ a, b, operation }: Props) {
  const { data } = useWasm(
    '/calc.wasm',
    (module) => {
      switch (operation) {
        case 'add': return module.add(a, b);
        case 'multiply': return module.multiply(a, b);
        case 'divide': return module.divide(a, b);
        default: return 0;
      }
    },
    [a, b, operation] // Re-execute when any change
  );

  return <div>Result: {data}</div>;
}
```

### Async Operations

```tsx
function AsyncProcessor({ data }: { data: Uint8Array }) {
  const { data: result, isExecuting } = useWasm(
    '/async.wasm',
    async (module) => {
      // Simulate async processing
      await new Promise(resolve => setTimeout(resolve, 100));
      return module.process(data);
    },
    [data]
  );

  return (
    <div>
      {isExecuting ? 'Processing...' : `Result: ${result}`}
    </div>
  );
}
```

### Manual Execution

```tsx
function ImageProcessor() {
  const [image, setImage] = useState<Uint8Array | null>(null);

  const { data, execute, isExecuting } = useWasm(
    '/image.wasm',
    (module) => module.blur(image, 5),
    [image]
  );

  const handleBlur = async () => {
    const result = await execute();
    console.log('Blur complete:', result);
  };

  return (
    <button onClick={handleBlur} disabled={isExecuting || !image}>
      {isExecuting ? 'Processing...' : 'Blur Image'}
    </button>
  );
}
```

### TypeScript with Custom Module Types

```tsx
import { useWasm } from 'wasm-effect';
import type { WasmExports } from 'wasm-effect';

interface CalculatorModule extends WasmExports {
  add: (a: number, b: number) => number;
  multiply: (a: number, b: number) => number;
  divide: (a: number, b: number) => number;
}

function TypedCalculator({ a, b }: { a: number; b: number }) {
  const { data } = useWasm<number, CalculatorModule>(
    '/calculator.wasm',
    (module) => {
      // TypeScript knows about add, multiply, divide
      return module.add(a, b);
    },
    [a, b]
  );

  return <div>Sum: {data}</div>;
}
```

### Memory Management

```tsx
function AdvancedProcessor({ data }: { data: Uint8Array }) {
  const { data: result } = useWasm(
    '/advanced.wasm',
    (module) => {
      // Allocate memory
      const ptr = module.malloc(data.length);

      // Write data to WASM memory
      const memory = new Uint8Array(module.memory.buffer);
      memory.set(data, ptr);

      // Process
      module.process(ptr, data.length);

      // Read result
      const result = memory.slice(ptr, ptr + data.length);

      // Free memory
      module.free(ptr);

      return Array.from(result);
    },
    [data]
  );

  return <div>Processed: {result?.length} bytes</div>;
}
```

### Error Handling with Retry

```tsx
function RobustProcessor({ input }: { input: string }) {
  const { data, error, execute, isLoading } = useWasm(
    '/processor.wasm',
    (module) => {
      if (!input) throw new Error('Input required');
      return module.process(input);
    },
    [input]
  );

  if (isLoading) return <div>Loading module...</div>;

  if (error) {
    return (
      <div>
        <p>Error: {error.message}</p>
        <button onClick={execute}>Retry</button>
      </div>
    );
  }

  return <div>Result: {data}</div>;
}
```

### Using Import Objects

```tsx
function WithImports() {
  const importObject = {
    env: {
      log: (x: number) => console.log('WASM log:', x),
      abort: () => console.error('WASM aborted'),
    },
  };

  const { data } = useWasm(
    '/module.wasm',
    (module) => module.compute(),
    [],
    { imports: importObject }
  );

  return <div>Result: {data}</div>;
}
```

## Cache Utilities

The library provides utilities for managing the WASM module cache:

```typescript
import {
  getCachedModule,
  setCachedModule,
  hasCachedModule,
  clearCachedModule,
  clearAllCachedModules,
  getCacheSize,
} from 'wasm-effect';

// Check if module is cached
if (hasCachedModule('/module.wasm')) {
  console.log('Module is cached');
}

// Get cache size
console.log('Cached modules:', getCacheSize());

// Clear specific module
clearCachedModule('/old-module.wasm');

// Clear all cached modules
clearAllCachedModules();
```

## Error Types

The library exports custom error types for better error handling:

```typescript
import { WasmLoadError, WasmExecutionError } from 'wasm-effect';

function Component() {
  const { error } = useWasm('/module.wasm', (m) => m.compute(), []);

  if (error instanceof WasmLoadError) {
    console.error('Failed to load:', error.path);
  } else if (error instanceof WasmExecutionError) {
    console.error('Execution failed:', error.cause);
  }
}
```

## Comparison with Other Libraries

| Feature | wasm-effect | react-wasm | use-wasm-ts |
|---------|-------------|------------|-------------|
| Module loading | ✅ | ✅ | ✅ |
| Callback with module | ✅ | ❌ | ❌ |
| Dependency tracking | ✅ | ❌ | ❌ |
| Automatic re-execution | ✅ | ❌ | ❌ |
| Result caching | ✅ | ❌ | ❌ |
| Cancellation support | ✅ | ❌ | ❌ |
| TypeScript | ✅ | Partial | ✅ |
| Manual execution | ✅ | ✅ | ✅ |

## Best Practices

### 1. Keep Callbacks Pure

```tsx
// Good: Pure function
const { data } = useWasm('/calc.wasm', (m) => m.add(a, b), [a, b]);

// Bad: Side effects in callback
const { data } = useWasm('/calc.wasm', (m) => {
  console.log('Computing...'); // Side effect
  return m.add(a, b);
}, [a, b]);
```

### 2. Use Explicit Dependencies

```tsx
// Good: All dependencies listed
const { data } = useWasm('/calc.wasm', (m) => m.compute(x, y), [x, y]);

// Bad: Missing dependencies
const { data } = useWasm('/calc.wasm', (m) => m.compute(x, y), [x]);
```

### 3. Handle Loading and Error States

```tsx
function Component() {
  const { data, isLoading, error } = useWasm(/* ... */);

  // Always handle all states
  if (isLoading) return <Loading />;
  if (error) return <Error error={error} />;
  if (!data) return <NoData />;

  return <Display data={data} />;
}
```

### 4. Use TypeScript for Type Safety

```tsx
interface MyModule extends WasmExports {
  compute: (x: number) => number;
}

// Full type safety
const { data } = useWasm<number, MyModule>(
  '/module.wasm',
  (module) => module.compute(42),
  []
);
```

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for details.

## License

MIT © Nishant Joshi

## Links

- [GitHub Repository](https://github.com/NishantJoshi00/wasm-effect)
- [Issue Tracker](https://github.com/NishantJoshi00/wasm-effect/issues)
- [NPM Package](https://www.npmjs.com/package/wasm-effect)

## Acknowledgments

Inspired by [SWR](https://swr.vercel.app/) and [React Query](https://tanstack.com/query).
