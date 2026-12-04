// Hardware detection + live resource utilisation.
//
// RAGE's console ports pick a quality baseline from the platform they run on
// and then hold a frame-time budget. The browser equivalent: read the WebGL
// renderer string (GPU), core count, device memory and supported caps, pick a
// tier, then sample real utilisation every frame.
import * as THREE from 'three';
import { QualityPresetName } from './benchmarkAndPasses';

export interface HardwareProfile {
  gpuVendor: string;
  gpuRenderer: string;
  isSoftwareRenderer: boolean;
  isMobile: boolean;
  cores: number;
  deviceMemoryGB: number | null;
  screenW: number;
  screenH: number;
  devicePixelRatio: number;
  maxTextureSize: number;
  maxSamples: number;
  maxAnisotropy: number;
  hasTimerQuery: boolean;
  hasFloatRenderTargets: boolean;
  webgl2: boolean;
  tier: QualityPresetName;
  tierReason: string;
}

export interface LiveUtilization {
  fps: number;
  frameTimeMs: number;
  gpuTimeMs: number | null;
  jsHeapMB: number | null;
  jsHeapLimitMB: number | null;
  gpuLoad: number | null;
  drawCalls: number;
  triangles: number;
  instances: number;
  renderScale: number;
  adaptiveScale: number;
}

function readGPUStrings(renderer: THREE.WebGLRenderer): { vendor: string; name: string } {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info') as {
      UNMASKED_VENDOR_WEBGL: number;
      UNMASKED_RENDERER_WEBGL: number;
    } | null;
    if (dbg) {
      return {
        vendor: String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)),
        name: String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)),
      };
    }
    return {
      vendor: String(gl.getParameter(gl.VENDOR)),
      name: String(gl.getParameter(gl.RENDERER)),
    };
  } catch {
    return { vendor: 'unknown', name: 'unknown' };
  }
}

/**
 * Detects the GPU and device class, then chooses the quality tier the same way
 * a console port chooses its platform baseline.
 */
export function detectHardware(renderer: THREE.WebGLRenderer): HardwareProfile {
  const { vendor, name } = readGPUStrings(renderer);
  const lower = `${vendor} ${name}`.toLowerCase();

  const isSoftwareRenderer =
    /swiftshader|llvmpipe|software|microsoft basic render|angle \(google, vulgen/i.test(lower) ||
    /swiftshader|llvmpipe/.test(lower);

  const ua = navigator.userAgent;
  const isMobile =
    /android|iphone|ipad|ipod|mobile|tablet/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && /macintosh/i.test(ua));

  const cores = navigator.hardwareConcurrency || 4;
  const deviceMemoryGB =
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null;

  const gl = renderer.getContext();
  const maxAnisotropy =
    gl.getExtension('EXT_texture_filter_anisotropic') !== null
      ? renderer.capabilities.getMaxAnisotropy()
      : 1;

  const hasTimerQuery = gl.getExtension('EXT_disjoint_timer_query_webgl2') !== null;
  const hasFloatRenderTargets = renderer.capabilities.isWebGL2;

  let tier: QualityPresetName = 'HIGH';
  let tierReason = 'balanced defaults';

  if (isSoftwareRenderer) {
    tier = 'LOW';
    tierReason = 'software renderer detected (no GPU acceleration)';
  } else if (isMobile) {
    tier = cores >= 8 ? 'MEDIUM' : 'LOW';
    tierReason = `mobile device, ${cores} cores`;
  } else if (/rtx|radeon rx|apple m[1-9]|arc a|rx 6|rx 7|geforce (gtx 1[6-9]|rtx)/i.test(lower)) {
    tier = cores >= 8 ? 'ULTRA' : 'HIGH';
    tierReason = `discrete GPU class (${name.slice(0, 48)})`;
  } else if (/intel|uhd|iris|hd graphics|apple/i.test(lower)) {
    tier = cores >= 8 ? 'HIGH' : 'MEDIUM';
    tierReason = `integrated GPU class (${name.slice(0, 48)})`;
  }

  if (deviceMemoryGB !== null && deviceMemoryGB <= 4 && tier === 'ULTRA') {
    tier = 'HIGH';
    tierReason += '; reduced for low system memory';
  }

  return {
    gpuVendor: vendor,
    gpuRenderer: name,
    isSoftwareRenderer,
    isMobile,
    cores,
    deviceMemoryGB,
    screenW: window.screen.width,
    screenH: window.screen.height,
    devicePixelRatio: window.devicePixelRatio || 1,
    maxTextureSize: renderer.capabilities.maxTextureSize,
    maxSamples: renderer.capabilities.maxSamples ?? 4,
    maxAnisotropy,
    hasTimerQuery,
    hasFloatRenderTargets,
    webgl2: renderer.capabilities.isWebGL2,
    tier,
    tierReason,
  };
}

export function sampleUtilization(
  renderer: THREE.WebGLRenderer,
  extras: {
    fps: number;
    frameTimeMs: number;
    gpuTimeMs: number | null;
    instances: number;
    renderScale: number;
    adaptiveScale: number;
  }
): LiveUtilization {
  const perf = performance as Performance & {
    memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
  };

  return {
    fps: extras.fps,
    frameTimeMs: extras.frameTimeMs,
    gpuTimeMs: extras.gpuTimeMs,
    jsHeapMB: perf.memory ? perf.memory.usedJSHeapSize / 1048576 : null,
    jsHeapLimitMB: perf.memory ? perf.memory.jsHeapSizeLimit / 1048576 : null,
    gpuLoad:
      extras.gpuTimeMs !== null && extras.frameTimeMs > 0
        ? Math.min(1, extras.gpuTimeMs / extras.frameTimeMs)
        : null,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    instances: extras.instances,
    renderScale: extras.renderScale,
    adaptiveScale: extras.adaptiveScale,
  };
}
