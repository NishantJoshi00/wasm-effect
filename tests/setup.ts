/**
 * Vitest setup file
 * Runs before all test files
 */

// Mock fetch for WebAssembly loading in tests
global.fetch = async (url: string | URL | Request): Promise<Response> => {
  const urlString = typeof url === 'string' ? url : url.toString();

  // Mock responses for test WASM files
  if (urlString.includes('test.wasm') || urlString.includes('calculator.wasm')) {
    // Create a minimal valid WASM module
    // This is the minimal WASM binary: (module)
    const wasmBytes = new Uint8Array([
      0x00, 0x61, 0x73, 0x6d, // Magic number \0asm
      0x01, 0x00, 0x00, 0x00, // Version 1
    ]);

    return new Response(wasmBytes.buffer, {
      status: 200,
      headers: { 'Content-Type': 'application/wasm' },
    });
  }

  // Return 404 for other paths
  return new Response(null, { status: 404, statusText: 'Not Found' });
};

// Cleanup after each test
afterEach(() => {
  // Clear any mocks or test state
});
