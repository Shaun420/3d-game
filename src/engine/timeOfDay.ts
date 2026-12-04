// RAGE / GTA-style time-of-day colour ramps ("timecyc").
//
// GTA San Andreas and GTA V drive sky, fog, ambient and sun colour from a
// hand-keyed 24-hour table rather than heavy post-processing: the whole mood
// changes because the *lighting colours* change, not because of screen filters.
// This module is that table, sampled every frame. Cost is one array walk.
import * as THREE from 'three';

export interface TimeOfDaySample {
  zenith: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  ambient: THREE.Color;
  sun: THREE.Color;
  sunIntensity: number;
  ambientIntensity: number;
  /** 0 = full night look, 1 = full day look (GTA SA day/night balance). */
  dayNightBalance: number;
}

interface KeyFrame {
  hour: number;
  zenith: number;
  horizon: number;
  fog: number;
  ambient: number;
  sun: number;
  sunIntensity: number;
  ambientIntensity: number;
}

// Hex values are sRGB; THREE.Color converts them to the linear working space.
const KEYFRAMES: KeyFrame[] = [
  // Deep night
  { hour: 0.0, zenith: 0x04091a, horizon: 0x0a1730, fog: 0x081222, ambient: 0x243352, sun: 0x6d86c4, sunIntensity: 0.28, ambientIntensity: 0.34 },
  // Pre-dawn
  { hour: 4.8, zenith: 0x0b1838, horizon: 0x27355c, fog: 0x222e4c, ambient: 0x465775, sun: 0x9fb0e0, sunIntensity: 0.5, ambientIntensity: 0.44 },
  // Sunrise: hard orange band at the horizon
  { hour: 6.3, zenith: 0x254782, horizon: 0xf2884a, fog: 0xd8875c, ambient: 0x8a7488, sun: 0xffab5e, sunIntensity: 1.65, ambientIntensity: 0.6 },
  // Morning
  { hour: 8.5, zenith: 0x2d6cc2, horizon: 0x9dcfe9, fog: 0xa6c6da, ambient: 0x96a6be, sun: 0xffe3b4, sunIntensity: 2.7, ambientIntensity: 0.74 },
  // Noon
  { hour: 12.5, zenith: 0x2a6cd4, horizon: 0xa6d6f0, fog: 0xb9d6e8, ambient: 0xa6b6ce, sun: 0xfff6e2, sunIntensity: 3.15, ambientIntensity: 0.8 },
  // Afternoon warmth starts
  { hour: 16.0, zenith: 0x2a62be, horizon: 0xeec888, fog: 0xdfc0a2, ambient: 0xaea79e, sun: 0xffdba4, sunIntensity: 2.95, ambientIntensity: 0.72 },
  // Golden hour
  { hour: 17.4, zenith: 0x28488e, horizon: 0xff9a4c, fog: 0xe7925e, ambient: 0xb08878, sun: 0xff9438, sunIntensity: 2.55, ambientIntensity: 0.62 },
  // Sunset: deepest orange
  { hour: 18.6, zenith: 0x1d2e64, horizon: 0xff682c, fog: 0xcd673a, ambient: 0x8a5a56, sun: 0xff6520, sunIntensity: 1.6, ambientIntensity: 0.5 },
  // Dusk
  { hour: 19.8, zenith: 0x122046, horizon: 0x8a3a58, fog: 0x4a2c48, ambient: 0x53486c, sun: 0xb06a9a, sunIntensity: 0.62, ambientIntensity: 0.42 },
  // Night again
  { hour: 21.5, zenith: 0x050a1c, horizon: 0x0a1730, fog: 0x081222, ambient: 0x243352, sun: 0x6d86c4, sunIntensity: 0.28, ambientIntensity: 0.34 },
  // Wraps to the first keyframe
  { hour: 24.0, zenith: 0x04091a, horizon: 0x0a1730, fog: 0x081222, ambient: 0x243352, sun: 0x6d86c4, sunIntensity: 0.28, ambientIntensity: 0.34 },
];

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Samples the 24-hour lighting table. Colors are blended in linear space so the
 * orange sunset does not wash out mid-transition.
 */
export function sampleTimeOfDay(hour: number): TimeOfDaySample {
  const h = ((hour % 24) + 24) % 24;

  let a = KEYFRAMES[0];
  let b = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
      a = KEYFRAMES[i];
      b = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, b.hour - a.hour);
  const t = smoothstep(Math.min(1, Math.max(0, (h - a.hour) / span)));

  const mix = (ca: number, cb: number) =>
    new THREE.Color(ca).lerp(new THREE.Color(cb), t);

  // GTA SA style day/night balance: full day 07:00-19:30, fading over an hour.
  const dayNightBalance =
    h < 5.5
      ? 0
      : h < 6.9
      ? (h - 5.5) / 1.4
      : h < 19.3
      ? 1
      : h < 20.8
      ? 1 - (h - 19.3) / 1.5
      : 0;

  return {
    zenith: mix(a.zenith, b.zenith),
    horizon: mix(a.horizon, b.horizon),
    fog: mix(a.fog, b.fog),
    ambient: mix(a.ambient, b.ambient),
    sun: mix(a.sun, b.sun),
    sunIntensity: a.sunIntensity + (b.sunIntensity - a.sunIntensity) * t,
    ambientIntensity: a.ambientIntensity + (b.ambientIntensity - a.ambientIntensity) * t,
    dayNightBalance,
  };
}

/** Human-readable clock string, e.g. 17:24. */
export function formatClock(hour: number): string {
  const h = Math.floor(((hour % 24) + 24) % 24);
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
