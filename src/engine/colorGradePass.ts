// ---------------------------------------------------------------------------
// ColorGradePass — GPU time-of-day color grading as a post-process.
//
// Applies an eye-perception color grade to the rendered scene without any
// CPU-side per-pixel work.  The grade is keyed to normalized time-of-day
// (0 = midnight, 0.5 = noon, 1 = midnight) and blends between:
//   * Day      — neutral, slightly warm daylight
//   * Evening  — yellow/orange sunset push (eye adaptation to low sun)
//   * Night    — deep blue, desaturated moonlight (Purkinje shift)
// All transitions use smoothstep so the grade drifts naturally as the sun
// moves — no hard cuts, no per-frame CPU color math.
// ---------------------------------------------------------------------------
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTimeOfDay: { value: 0.5 }, // 0..1 normalized 24h cycle
    uIntensity: { value: 1.0 }, // 0..1 blend strength (0 = off)
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTimeOfDay;
    uniform float uIntensity;
    varying vec2 vUv;

    // Grade targets (RGB multipliers applied to scene colour)
    const vec3 gradeDay      = vec3(1.00, 0.98, 0.92); // neutral warm daylight
    const vec3 gradeEvening  = vec3(1.18, 0.88, 0.60); // yellow-orange sunset
    const vec3 gradeNight    = vec3(0.55, 0.65, 0.95); // cool blue moonlight

    // Smoothstep-based phase mixing. Returns a single grade colour for tod.
    vec3 gradeForTime(float tod) {
      // Phase boundaries in normalized 0..1 time (0 = midnight, 0.5 = noon)
      float dawn    = smoothstep(0.20, 0.30, tod);   // ~5-7am
      float dayOn   = smoothstep(0.30, 0.45, tod);   // ~7-11am
      float dayOff  = smoothstep(0.60, 0.72, tod);   // ~3-5pm  evening onset
      float nightOn = smoothstep(0.80, 0.90, tod);   // ~7-9pm  night onset
      float nightOff= smoothstep(0.00, 0.10, tod);   // midnight-2am still night

      // Day <-> Evening blend
      vec3 dayGrade = mix(gradeDay, gradeEvening, dayOff);

      // Evening <-> Night blend
      vec3 nightGrade = mix(gradeEvening, gradeNight, nightOn);

      // Night <-> Day wrap (after midnight back toward morning/day)
      vec3 wrappedGrade = mix(nightGrade, dayGrade, dawn);

      // Pre-dawn: still night until dawn begins
      float preDawn = 1.0 - dawn;
      vec3 finalGrade = mix(wrappedGrade, dayGrade, preDawn);

      return finalGrade;
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 g = gradeForTime(uTimeOfDay);

      // Tint toward the grade, preserving luminance.  uIntensity scales the
      // effect: 0 = untouched scene, 1 = full grade.
      vec3 graded = mix(texel.rgb, texel.rgb * g, uIntensity);

      gl_FragColor = vec4(graded, texel.a);
    }
  `,
};

export class ColorGradePass extends ShaderPass {
  constructor() {
    super(ColorGradeShader);
    this.enabled = true;
    this.needsSwap = true;
  }

  /** Normalized time of day (0 = midnight, 0.5 = noon, 1 = midnight). */
  setTimeOfDay(tod01: number) {
    this.uniforms['uTimeOfDay'].value = tod01;
  }

  setIntensity(intensity: number) {
    this.uniforms['uIntensity'].value = intensity;
  }
}
