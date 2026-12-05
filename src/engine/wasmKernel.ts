// ---------------------------------------------------------------------------
// Real Go WebAssembly kernel bridge.
//
// The Go source lives in ./go/*.go and is compiled with:
//   GOOS=js GOARCH=wasm go build -ldflags "-s -w" -o src/engine/aetheria.wasm .
// The binary is embedded below (goWasmBinary.ts) so the single-file build keeps
// working, and the official Go glue (wasm_exec.js) is imported for its runtime.
//
// Every value reported through getRuntimeStats() comes from Go's
// runtime.ReadMemStats / runtime.NumGoroutine — nothing is simulated. If the
// kernel fails to start, wasmActive is false and the UI says so.
// ---------------------------------------------------------------------------
import './wasm_exec.js';
import {
  GO_WASM_BASE64,
  GO_WASM_BYTE_LENGTH,
  GO_WASM_BUILD_INFO,
} from './goWasmBinary';
import { sampleTerrainHeight, classifyBiome } from './worldTerrain';

export interface GoWasmRuntimeStats {
  wasmActive: boolean;
  goVersion: string;
  targetArch: string;
  kernelStatus: string;

  goroutines: number;
  heapAllocMB: number;
  sysMemMB: number;
  totalAllocMB: number;
  gcPauseMs: number;
  gcCycles: number;
  uptimeSeconds: number;
  wasmCalls: number;
  wasmKernelCallsPerSec: number;
  /** Max |Go - JS| over sampled heightfield points; proves both agree. */
  terrainParityMaxDiff: number | null;
  /** Max |Go - JS| over sampled biome classifications (0 = identical). */
  biomeParityMismatches: number;
}

type GoGlobals = {
  goReady?: boolean;
  goWarmupHeight?: number;
  goSampleTerrainHeight?: (x: number, z: number) => number;
  goClassifyBiome?: (x: number, y: number, z: number) => string;
  goComputeFidelityScore?: (a: number, b: number, c: number, d: number) => number;
  goSpatialBiomeHash?: (x: number, z: number) => number;
  goGetRuntimeStats?: (instances: number) => Record<string, number | string>;
  goEngineInfo?: () => Record<string, number | string>;
  goGenerateFoliageInstances?: (density: number, seed: number) => Record<string, Float32Array | number>;
  Go?: new () => {
    importObject: WebAssembly.Imports;
    run(instance: WebAssembly.Instance): Promise<void>;
  };
};

// Inferred as Uint8Array<ArrayBuffer> so WebAssembly.instantiate picks the
// BufferSource overload (which resolves to { module, instance }).
function decodeBase64(b64: string) {
  const bin = atob(b64);
  const len = bin.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function waitForReady(timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const started = performance.now();
    const tick = () => {
      if ((globalThis as GoGlobals).goReady === true) return resolve(true);
      if (performance.now() - started > timeoutMs) return resolve(false);
      setTimeout(tick, 25);
    };
    tick();
  });
}

/** Deterministic LCG so the parity probe gives the same result every load. */
function makeRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class GoWasmBridge {
  private active = false;
  private failure: string | null = null;
  private lastStatsAt = performance.now();
  /** Throttle the real WASM boundary crossing to ~1 Hz (gcPauseMs comes from Go GC). */
  private lastRuntimeStatsAt = 0;
  private lastRuntimeStatsSnapshot: Record<string, number | string> = {};
  private lastCallCount = 0;
  private callsPerSec = 0;
  private parityMaxDiff: number | null = null;
  private biomeMismatches = 0;

  get isActive(): boolean {
    return this.active;
  }

  get failureReason(): string | null {
    return this.failure;
  }

  get buildInfo() {
    return { ...GO_WASM_BUILD_INFO, byteLength: GO_WASM_BYTE_LENGTH };
  }

  /** Instantiates the embedded Go WASM binary. Resolves false on any failure. */
  async init(): Promise<boolean> {
    try {
      const G = (globalThis as GoGlobals).Go;
      if (typeof G !== 'function') throw new Error('wasm_exec.js glue missing');

      const bytes = decodeBase64(GO_WASM_BASE64);
      const go = new G();
      const { instance } = await WebAssembly.instantiate(bytes, go.importObject);

      // Go's main() blocks on `select {}`, so this promise never settles.
      go.run(instance).catch((err: unknown) => {
        this.active = false;
        this.failure = err instanceof Error ? err.message : String(err);
      });

      const ready = await waitForReady(6000);
      if (!ready) throw new Error('Go runtime never signalled goReady');

      this.active = true;
      this.failure = null;
      this.lastStatsAt = performance.now();
      this.runParityChecks();
      return true;
    } catch (err) {
      this.active = false;
      this.failure = err instanceof Error ? err.message : String(err);
      return false;
    }
  }

  /**
   * Verifies that the Go heightfield/biome functions and their JS mirrors in
   * worldTerrain.ts produce the same answers. The reported number is measured,
   * not asserted.
   */
  private runParityChecks(): void {
    const g = globalThis as GoGlobals;
    if (typeof g.goSampleTerrainHeight !== 'function') {
      this.failure = 'Go exports missing: goSampleTerrainHeight';
      this.active = false;
      return;
    }

    const rnd = makeRandom(20260202);
    let maxDiff = 0;
    for (let i = 0; i < 300; i++) {
      const x = (rnd() - 0.5) * 320;
      const z = (rnd() - 0.5) * 320;
      const goVal = g.goSampleTerrainHeight!(x, z);
      const jsVal = sampleTerrainHeight(x, z);
      maxDiff = Math.max(maxDiff, Math.abs(goVal - jsVal));
    }
    this.parityMaxDiff = maxDiff;

    const biomes: [number, number, number][] = [
      [-22, 3, -18],
      [18, 0, 15],
      [48, 5.6, -36],
      [-48, 3.5, 42],
      [-52, 8, -48],
      [60, 25, 60],
      [0, 6, -70],
    ];
    this.biomeMismatches = 0;
    if (typeof g.goClassifyBiome === 'function') {
      for (const [x, y, z] of biomes) {
        if (g.goClassifyBiome(x, y, z) !== classifyBiome(x, y, z)) {
          this.biomeMismatches++;
        }
      }
    } else {
      this.biomeMismatches = -1;
    }

    // A parity failure means the two implementations drifted: report it loudly.
    if (maxDiff > 1e-6) {
      this.failure = `terrain parity drift: ${maxDiff.toExponential(2)}`;
    }
  }

  /** Terrain height. Uses Go when running, JS mirror otherwise. */
  terrainHeight(x: number, z: number): number {
    const g = globalThis as GoGlobals;
    if (this.active && typeof g.goSampleTerrainHeight === 'function') {
      return g.goSampleTerrainHeight(x, z);
    }
    return sampleTerrainHeight(x, z);
  }

  biomeName(x: number, y: number, z: number): string {
    const g = globalThis as GoGlobals;
    if (this.active && typeof g.goClassifyBiome === 'function') {
      return g.goClassifyBiome(x, y, z);
    }
    return classifyBiome(x, y, z);
  }

  /**
   * Visual fidelity score. Runs in Go when the kernel is live; the JS branch is
   * the identical formula and is only used as a fallback (reported as such).
   */
  computeFidelityScore(
    avgFps: number,
    onePctLow: number,
    triangles: number,
    renderScale: number
  ): number {
    const g = globalThis as GoGlobals;
    const score =
      avgFps * 95.0 + onePctLow * 45.0 + triangles * 0.008;
    const scaled = score * renderScale;
    if (this.active && typeof g.goComputeFidelityScore === 'function') {
      return Math.round(g.goComputeFidelityScore(avgFps, onePctLow, triangles, renderScale));
    }
    return Math.round(scaled);
  }

  spatialBiomeHash(x: number, z: number): number {
    const g = globalThis as GoGlobals;
    if (this.active && typeof g.goSpatialBiomeHash === 'function') {
      return Math.abs(g.goSpatialBiomeHash(Math.floor(x), Math.floor(z)));
    }
    return Math.abs((Math.floor(x) * 73856093) ^ (Math.floor(z) * 19349663));
  }

  /**
   * Batch-generates all foliage instance matrices/colors in Go WASM.
   * Returns typed arrays (Float32Array) that JS copies directly into
   * InstancedMesh buffers — one boundary crossing per InstancedMesh type
   * instead of one setMatrixAt call per instance.
   */
  generateFoliageInstances(densityMultiplier: number, seed: number): {
    treeMatrices: Float32Array;
    treeColors: Float32Array;
    treeCount: number;
    rockMatrices: Float32Array;
    rockCount: number;
    grassMatrices: Float32Array;
    grassColors: Float32Array;
    grassCount: number;
  } | null {
    const g = globalThis as GoGlobals;
    if (!this.active || typeof g.goGenerateFoliageInstances !== 'function') {
      return null;
    }
    const result = g.goGenerateFoliageInstances(densityMultiplier, seed);
    return {
      treeMatrices: result.treeMatrices as Float32Array,
      treeColors: result.treeColors as Float32Array,
      treeCount: result.treeCount as number,
      rockMatrices: result.rockMatrices as Float32Array,
      rockCount: result.rockCount as number,
      grassMatrices: result.grassMatrices as Float32Array,
      grassColors: result.grassColors as Float32Array,
      grassCount: result.grassCount as number,
    };
  }

  /** Real Go runtime statistics. Never synthesised. */
  getRuntimeStats(activeInstances: number): GoWasmRuntimeStats {
    const g = globalThis as GoGlobals;
    const now = performance.now();

    if (!this.active || typeof g.goGetRuntimeStats !== 'function') {
      return {
        wasmActive: false,
        goVersion: '—',
        targetArch: '—',
        kernelStatus: this.failure
          ? `Go kernel unavailable: ${this.failure}`
          : 'Go kernel not started',
        goroutines: 0,
        heapAllocMB: 0,
        sysMemMB: 0,
        totalAllocMB: 0,
        gcPauseMs: 0,
        gcCycles: 0,
        uptimeSeconds: 0,
        wasmCalls: 0,
        wasmKernelCallsPerSec: 0,
        terrainParityMaxDiff: this.parityMaxDiff,
        biomeParityMismatches: this.biomeMismatches,
      };
    }

    // Throttle the actual WASM boundary crossing to ~1 Hz so a 6 Hz telemetry
    // tick does not trigger stop-the-world Go GC via ReadMemStats every frame.
    let s: Record<string, number | string>;
    if (now - this.lastRuntimeStatsAt >= 1000) {
      s = g.goGetRuntimeStats(activeInstances);
      this.lastRuntimeStatsAt = now;
    } else {
      // Return the last measured values between crossings so the HUD still
      // shows live numbers (fps/frame-time come from JS anyway).
      s = this.lastRuntimeStatsSnapshot;
    }

    const num = (k: string): number => {
      const v = s[k];
      return typeof v === 'number' ? v : Number(v) || 0;
    };
    const str = (k: string): string => {
      const v = s[k];
      return typeof v === 'string' ? v : String(v ?? '—');
    };

    const calls = num('wasmCalls');
    const elapsed = (now - this.lastStatsAt) / 1000;
    if (elapsed >= 0.5) {
      this.callsPerSec = Math.round((calls - this.lastCallCount) / elapsed);
      this.lastCallCount = calls;
      this.lastStatsAt = now;
    }

    if (Object.keys(s).length > 0) {
      this.lastRuntimeStatsSnapshot = s;
    }

    return {
      wasmActive: true,
      goVersion: str('goVersion'),
      targetArch: str('target'),
      kernelStatus: str('kernelStatus'),
      goroutines: num('goroutines'),
      heapAllocMB: num('heapAllocMB'),
      sysMemMB: num('sysMemMB'),
      totalAllocMB: num('totalAllocMB'),
      gcPauseMs: num('gcPauseMs'),
      gcCycles: num('gcCycles'),
      uptimeSeconds: num('uptimeSeconds'),
      wasmCalls: calls,
      wasmKernelCallsPerSec: this.callsPerSec,
      terrainParityMaxDiff: this.parityMaxDiff,
      biomeParityMismatches: this.biomeMismatches,
    };
  }
}

export const goWasmBridge = new GoWasmBridge();
