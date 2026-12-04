// Minimal declarations for assets outside the TypeScript source tree.

// Official Go WebAssembly glue shipped with the Go toolchain
// (misc/wasm/wasm_exec.js). It assigns the Go class to globalThis at import
// time; there is no module export to type.
declare module '*/wasm_exec.js' {
  global {
    class Go {
      importObject: WebAssembly.Imports;
      run(instance: WebAssembly.Instance): Promise<void>;
    }
  }
}

// Raw source imports used by the Go code inspector.
declare module '*.go?raw' {
  const src: string;
  export default src;
}

declare module '*.mod?raw' {
  const src: string;
  export default src;
}
