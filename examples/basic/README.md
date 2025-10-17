# Basic Example

This example demonstrates the basic usage of `wasm-effect`.

## Code

```tsx
import React, { useState } from 'react';
import { useWasm } from 'wasm-effect';
import type { WasmExports } from 'wasm-effect';

// Define the WASM module interface
interface CalculatorModule extends WasmExports {
  add: (a: number, b: number) => number;
  multiply: (a: number, b: number) => number;
}

function Calculator() {
  const [a, setA] = useState(5);
  const [b, setB] = useState(10);

  // Use the WASM module with automatic dependency tracking
  const { data, isLoading, error, isExecuting } = useWasm<number, CalculatorModule>(
    '/calculator.wasm',
    (module) => {
      // This callback is called whenever a or b changes
      return module.add(a, b);
    },
    [a, b] // Dependencies - re-execute when these change
  );

  if (isLoading) {
    return <div>Loading WASM module...</div>;
  }

  if (error) {
    return <div>Error: {error.message}</div>;
  }

  return (
    <div>
      <h1>WASM Calculator</h1>

      <div>
        <label>
          A: <input
            type="number"
            value={a}
            onChange={(e) => setA(Number(e.target.value))}
          />
        </label>
      </div>

      <div>
        <label>
          B: <input
            type="number"
            value={b}
            onChange={(e) => setB(Number(e.target.value))}
          />
        </label>
      </div>

      <div>
        <strong>Result:</strong> {isExecuting ? 'Computing...' : data}
      </div>
    </div>
  );
}

export default Calculator;
```

## Key Concepts

1. **Module Loading**: The WASM module is loaded automatically on component mount
2. **Dependency Tracking**: The callback re-executes whenever `a` or `b` changes
3. **Type Safety**: TypeScript provides full type checking for the WASM module
4. **State Management**: Loading, error, and execution states are handled automatically
5. **Caching**: The WASM module is cached globally - subsequent uses are instant

## Running the Example

1. Build a simple WASM module with an `add` function (using Rust, C, or AssemblyScript)
2. Place the compiled `calculator.wasm` in your public directory
3. Import and use the `Calculator` component

## WASM Module Example (Rust)

```rust
#[no_mangle]
pub extern "C" fn add(a: i32, b: i32) -> i32 {
    a + b
}

#[no_mangle]
pub extern "C" fn multiply(a: i32, b: i32) -> i32 {
    a * b
}
```

Compile with:
```bash
rustc --target wasm32-unknown-unknown --crate-type=cdylib calculator.rs -O
```
