// GPU frame timing via EXT_disjoint_timer_query_webgl2.
//
// requestAnimationFrame measures CPU-side frame pacing and is capped by the
// display refresh rate, so it cannot tell two GPUs apart when both hold 60 fps.
// TIME_ELAPSED_EXT measures actual GPU execution time for the render passes.
// The extension is unavailable on some drivers/browsers; callers must handle a
// null result and say so rather than inventing a number.

export class GpuFrameTimer {
  private gl: WebGL2RenderingContext | null = null;
  private ext: {
    TIME_ELAPSED_EXT: number;
    GPU_DISJOINT_EXT: number;
  } | null = null;
  private query: WebGLQuery | null = null;
  private pending = false;
  private lastMs: number | null = null;
  private failures = 0;

  constructor(gl: WebGL2RenderingContext | null) {
    if (!gl) return;
    this.gl = gl;
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return;
    this.ext = ext as unknown as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };
    try {
      this.query = gl.createQuery();
    } catch {
      this.query = null;
      this.ext = null;
    }
  }

  get supported(): boolean {
    return this.gl !== null && this.ext !== null && this.query !== null;
  }

  /** Most recent GPU frame time in ms, or null when never measured. */
  get lastFrameMs(): number | null {
    return this.lastMs;
  }

  get failureCount(): number {
    return this.failures;
  }

  begin(): void {
    if (!this.supported || this.pending) return;
    try {
      this.gl!.beginQuery(this.ext!.TIME_ELAPSED_EXT, this.query!);
    } catch {
      this.failures++;
      this.ext = null;
    }
  }

  end(): void {
    if (!this.supported || this.pending) return;
    try {
      this.gl!.endQuery(this.ext!.TIME_ELAPSED_EXT);
      this.pending = true;
    } catch {
      this.failures++;
      this.ext = null;
    }
  }

  /** Reads back a completed query without stalling the pipeline. */
  poll(): number | null {
    if (!this.supported || !this.pending) return this.lastMs;
    const gl = this.gl!;
    const ext = this.ext!;
    try {
      const available = gl.getQueryParameter(this.query!, gl.QUERY_RESULT_AVAILABLE);
      if (!available) return this.lastMs;
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      if (!disjoint) {
        const nanos = gl.getQueryParameter(this.query!, gl.QUERY_RESULT) as number;
        this.lastMs = nanos / 1e6;
      }
      this.pending = false;
    } catch {
      this.failures++;
    }
    return this.lastMs;
  }
}
