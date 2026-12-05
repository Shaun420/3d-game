import * as THREE from 'three';
import { goWasmBridge } from './wasmKernel';

export type QualityPresetName = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA' | 'EXTREME';

export type DebugRenderMode =
  | 'final-pbr'
  | 'wireframe'
  | 'normals'
  | 'roughness-unlit'
  | 'depth-fog';

export type ToneMappingOption = 'ACESFilmic' | 'AgX' | 'Reinhard' | 'Cineon' | 'Linear';

export type CameraMode = 'third-person' | 'first-person' | 'free-fly';

export interface GraphicsSettings {
  preset: QualityPresetName;
  renderScale: number;
  shadowMapSize: 512 | 1024 | 2048 | 4096;
  shadowsEnabled: boolean;
  foliageDensity: number;
  bloomEnabled: boolean;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  toneMapping: ToneMappingOption;
  exposure: number;
  timeOfDay: number; // 0..24 hours
  autoTimeCycle: boolean;
  fogDensity: number;
  anisotropy: number;
  waterReflections: boolean;
  godRaysEnabled: boolean;
  debugMode: DebugRenderMode;
  colorGradeEnabled: boolean;
}

export const QUALITY_PRESETS: Record<QualityPresetName, Partial<GraphicsSettings>> = {
  LOW: {
    preset: 'LOW',
    renderScale: 0.65,
    shadowMapSize: 512,
    shadowsEnabled: false,
    foliageDensity: 0.35,
    bloomEnabled: false,
    bloomStrength: 0.0,
    waterReflections: false,
    godRaysEnabled: false,
    colorGradeEnabled: false,
    anisotropy: 1,
  },
  MEDIUM: {
    preset: 'MEDIUM',
    renderScale: 0.85,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    foliageDensity: 0.65,
    bloomEnabled: true,
    bloomStrength: 0.35,
    waterReflections: true,
    godRaysEnabled: true,
    colorGradeEnabled: true,
    anisotropy: 4,
  },
  HIGH: {
    preset: 'HIGH',
    renderScale: 1.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    foliageDensity: 1.0,
    bloomEnabled: true,
    bloomStrength: 0.48,
    waterReflections: true,
    godRaysEnabled: true,
    colorGradeEnabled: true,
    anisotropy: 8,
  },
  ULTRA: {
    preset: 'ULTRA',
    renderScale: 1.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    foliageDensity: 1.35,
    bloomEnabled: true,
    bloomStrength: 0.56,
    waterReflections: true,
    godRaysEnabled: true,
    colorGradeEnabled: true,
    anisotropy: 16,
  },
  EXTREME: {
    preset: 'EXTREME',
    renderScale: 1.25,
    shadowMapSize: 4096,
    shadowsEnabled: true,
    foliageDensity: 1.85,
    bloomEnabled: true,
    bloomStrength: 0.65,
    waterReflections: true,
    godRaysEnabled: true,
    colorGradeEnabled: true,
    anisotropy: 16,
  },
};

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  preset: 'ULTRA',
  renderScale: 1.0,
  shadowMapSize: 2048,
  shadowsEnabled: true,
  foliageDensity: 1.2,
  bloomEnabled: true,
  bloomStrength: 0.52,
  bloomThreshold: 0.72,
  bloomRadius: 0.45,
  toneMapping: 'ACESFilmic',
  exposure: 1.12,
  timeOfDay: 16.35, // Golden Hour default for dramatic long shadows & warm sky
  autoTimeCycle: false,
  fogDensity: 0.0032,
  anisotropy: 16,
  waterReflections: true,
  godRaysEnabled: true,
  colorGradeEnabled: true,
  debugMode: 'final-pbr',
};

export interface BenchmarkStageInfo {
  index: number;
  name: string;
  subtitle: string;
  focusMetric: string;
}

export const BENCHMARK_STAGES: BenchmarkStageInfo[] = [
  {
    index: 0,
    name: 'STAGE 1 // PBR LOOKDEV & KHRONOS HELMET',
    subtitle: 'Testing Metallic/Roughness, Clearcoat & 2K Tangent-Space Normal Maps',
    focusMetric: 'PBR Shader ALU & Specular IBL',
  },
  {
    index: 1,
    name: 'STAGE 2 // MIRROR LAKE GERSTNER WATER PASS',
    subtitle: 'Testing Multi-Wave Vertex Displacement, Fresnel Sky Reflection & Morph Wildlife',
    focusMetric: 'Custom GLSL Water & Alpha Blending',
  },
  {
    index: 2,
    name: 'STAGE 3 // ANCIENT SUN-DIAL RUINS & GOD-RAYS',
    subtitle: 'Testing Cascaded PCF Shadow Maps, Volumetric Shafts & Ashlar Stonework',
    focusMetric: 'Shadow Map Sampling & Volumetric Overdraw',
  },
  {
    index: 3,
    name: 'STAGE 4 // WHISPERING PINES & CRYSTAL OBELISK',
    subtitle: 'Testing High-Density GPU Instanced Foliage & Multi-Light Specular Basin',
    focusMetric: 'Vertex Instancing & Dynamic Point Lights',
  },
];

export interface BenchmarkResultReport {
  score: number;
  scoreComputedBy: 'Go WASM kernel' | 'JS fallback (Go kernel offline)';
  tier: 'PLATINUM ULTRA' | 'GOLD HIGH-FIDELITY' | 'SILVER BALANCED' | 'BRONZE ENTRY';
  avgFps: number;
  onePercentLowFps: number;
  pointOnePercentLowFps: number;
  minFrameTimeMs: number;
  maxFrameTimeMs: number;
  avgFrameTimeMs: number;
  totalFrames: number;
  peakTriangles: number;
  peakDrawCalls: number;
  presetUsed: QualityPresetName;
  renderScaleUsed: number;
  shadowMapUsed: number;
  stageAvgFps: [number, number, number, number];
  frameHistoryMs: number[];
  /** GPU TIME_ELAPSED_EXT average in ms; null when the extension is unavailable. */
  avgGpuMs: number | null;
  gpuSampleCount: number;
  /** Honest statement of how frame times were measured. */
  timingNote: string;
}

// Camera spline path for the 24-second automated benchmark pass
const BENCHMARK_CAM_POINTS = [
  new THREE.Vector3(-22, 6.2, -3.5),
  new THREE.Vector3(-12, 7.0, -14.0),
  new THREE.Vector3(4, 5.5, 24.0),
  new THREE.Vector3(28, 7.5, 26.0),
  new THREE.Vector3(36, 11.5, -20.0),
  new THREE.Vector3(56, 10.5, -42.0),
  new THREE.Vector3(0, 18.0, -48.0),
  new THREE.Vector3(-42, 11.0, -34.0),
  new THREE.Vector3(-54, 10.5, 26.0),
  new THREE.Vector3(-34, 8.5, 46.0),
  new THREE.Vector3(-22, 6.5, -4.0),
];

const BENCHMARK_LOOK_POINTS = [
  new THREE.Vector3(-22, 4.2, -18),
  new THREE.Vector3(-22, 4.0, -18),
  new THREE.Vector3(18, 0.5, 15),
  new THREE.Vector3(18, 2.0, 15),
  new THREE.Vector3(48, 8.0, -36),
  new THREE.Vector3(48, 7.0, -36),
  new THREE.Vector3(-30, 8.0, -44),
  new THREE.Vector3(-52, 6.0, -48),
  new THREE.Vector3(-48, 7.5, 42),
  new THREE.Vector3(-48, 7.0, 42),
  new THREE.Vector3(-22, 4.2, -18),
];

export class BenchmarkController {
  private camCurve = new THREE.CatmullRomCurve3(BENCHMARK_CAM_POINTS, false, 'catmullrom', 0.5);
  private lookCurve = new THREE.CatmullRomCurve3(BENCHMARK_LOOK_POINTS, false, 'catmullrom', 0.5);

  public isRunning = false;
  public durationSeconds = 20.0;
  public elapsedSeconds = 0;
  private frameTimesMs: number[] = [];
  private stageFrameTimes: [number[], number[], number[], number[]] = [[], [], [], []];
  private peakTriangles = 0;
  private peakDrawCalls = 0;
  /** GPU TIME_ELAPSED_EXT samples pushed by the render loop while running. */
  public gpuTimesMs: number[] = [];

  start() {
    this.isRunning = true;
    this.elapsedSeconds = 0;
    this.frameTimesMs = [];
    this.stageFrameTimes = [[], [], [], []];
    this.peakTriangles = 0;
    this.peakDrawCalls = 0;
    this.gpuTimesMs = [];
  }

  stop() {
    this.isRunning = false;
  }

  update(
    dtSec: number,
    camera: THREE.PerspectiveCamera,
    triangles: number,
    drawCalls: number
  ): { progress: number; stage: BenchmarkStageInfo; finished: boolean } {
    this.elapsedSeconds += dtSec;
    const progress = Math.min(1.0, this.elapsedSeconds / this.durationSeconds);

    const frameMs = dtSec * 1000;
    if (frameMs > 1 && frameMs < 250) {
      this.frameTimesMs.push(frameMs);
      const stageIdx = Math.min(3, Math.floor(progress * 4));
      this.stageFrameTimes[stageIdx].push(frameMs);
    }

    if (triangles > this.peakTriangles) this.peakTriangles = triangles;
    if (drawCalls > this.peakDrawCalls) this.peakDrawCalls = drawCalls;

    const camPos = this.camCurve.getPointAt(progress);
    const lookPos = this.lookCurve.getPointAt(progress);
    camera.position.copy(camPos);
    camera.lookAt(lookPos);

    const stageIdx = Math.min(3, Math.floor(progress * 4));
    const finished = progress >= 1.0;
    if (finished) {
      this.isRunning = false;
    }

    return {
      progress,
      stage: BENCHMARK_STAGES[stageIdx],
      finished,
    };
  }

  buildReport(settings: GraphicsSettings): BenchmarkResultReport {
    const samples = this.frameTimesMs.length > 0 ? [...this.frameTimesMs] : [16.6];
    const sortedDesc = [...samples].sort((a, b) => b - a); // Highest ms (slowest frames) first

    const sumMs = samples.reduce((acc, v) => acc + v, 0);
    const avgFrameTimeMs = sumMs / samples.length;
    const avgFps = 1000 / Math.max(1, avgFrameTimeMs);

    const onePctCount = Math.max(1, Math.floor(samples.length * 0.01));
    const onePctAvgMs =
      sortedDesc.slice(0, onePctCount).reduce((acc, v) => acc + v, 0) / onePctCount;
    const onePercentLowFps = 1000 / Math.max(1, onePctAvgMs);

    const pointOnePctMs = sortedDesc[0] || avgFrameTimeMs;
    const pointOnePercentLowFps = 1000 / Math.max(1, pointOnePctMs);

    const minFrameTimeMs = sortedDesc[sortedDesc.length - 1] || 16.6;
    const maxFrameTimeMs = sortedDesc[0] || 16.6;

    const stageAvgFps = this.stageFrameTimes.map((arr) => {
      if (arr.length === 0) return Math.round(avgFps);
      const avgMs = arr.reduce((a, b) => a + b, 0) / arr.length;
      return Math.round(1000 / Math.max(1, avgMs));
    }) as [number, number, number, number];

    // Compute score via in-browser Go WebAssembly (.wasm) kernel!
    const score = goWasmBridge.computeFidelityScore(
      avgFps,
      onePercentLowFps,
      this.peakTriangles,
      settings.renderScale * (settings.foliageDensity * 0.4 + 0.6)
    );

    let tier: BenchmarkResultReport['tier'] = 'SILVER BALANCED';
    if (score >= 8200) tier = 'PLATINUM ULTRA';
    else if (score >= 6000) tier = 'GOLD HIGH-FIDELITY';
    else if (score < 3800) tier = 'BRONZE ENTRY';

    // Downsample frame history to 60 bars for histogram visualization
    const histCount = 60;
    const frameHistoryMs: number[] = [];
    for (let i = 0; i < histCount; i++) {
      const idx = Math.min(samples.length - 1, Math.floor((i / histCount) * samples.length));
      frameHistoryMs.push(Number(samples[idx].toFixed(1)));
    }

    const gpuSamples = this.gpuTimesMs.filter((v) => Number.isFinite(v) && v > 0 && v < 2000);
    const avgGpuMs =
      gpuSamples.length > 0
        ? Number((gpuSamples.reduce((a, b) => a + b, 0) / gpuSamples.length).toFixed(2))
        : null;

    return {
      score,
      scoreComputedBy: goWasmBridge.isActive
        ? 'Go WASM kernel'
        : 'JS fallback (Go kernel offline)',
      tier,
      avgFps: Math.round(avgFps),
      onePercentLowFps: Math.round(onePercentLowFps),
      pointOnePercentLowFps: Math.round(pointOnePercentLowFps),
      minFrameTimeMs: Number(minFrameTimeMs.toFixed(2)),
      maxFrameTimeMs: Number(maxFrameTimeMs.toFixed(2)),
      avgFrameTimeMs: Number(avgFrameTimeMs.toFixed(2)),
      totalFrames: samples.length,
      peakTriangles: this.peakTriangles,
      peakDrawCalls: this.peakDrawCalls,
      presetUsed: settings.preset,
      renderScaleUsed: settings.renderScale,
      shadowMapUsed: settings.shadowMapSize,
      stageAvgFps,
      frameHistoryMs,
      avgGpuMs,
      gpuSampleCount: gpuSamples.length,
      timingNote:
        avgGpuMs !== null
          ? `CPU frame pacing via requestAnimationFrame (capped by display refresh) plus ${gpuSamples.length} GPU samples from EXT_disjoint_timer_query_webgl2.`
          : 'CPU frame pacing via requestAnimationFrame only, which is capped by display refresh. EXT_disjoint_timer_query_webgl2 is unavailable here, so GPU execution time was not measured.',
    };
  }
}
