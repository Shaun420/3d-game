import * as THREE from 'three';
import { PBRTextureSet } from './pbrGenerator';

export interface WorldLandmark {
  id: string;
  name: string;
  subtitle: string;
  category: 'PBR & Reflections' | 'Water & Shaders' | 'Shadows & God-Rays' | 'GPU Instancing' | 'Dynamic Lighting';
  x: number;
  z: number;
  color: string;
  description: string;
  cameraOffset: [number, number, number];
}

export const WORLD_LANDMARKS: WorldLandmark[] = [
  {
    id: 'pbr-sanctuary',
    name: 'PBR Calibration Sanctuary',
    subtitle: 'Khronos Helmet + LookDev Sphere Array',
    category: 'PBR & Reflections',
    x: -22,
    z: -18,
    color: '#00F0FF',
    description:
      'Tests Metallic/Roughness energy conservation, Clearcoat reflections, Sobel tangent-space normal maps, and live online glTF 2.0 assets (licenses listed per asset).',
    cameraOffset: [0, 5.5, 13],
  },
  {
    id: 'mirror-lake',
    name: 'Sunlit Mirror Lake Pavilion',
    subtitle: 'Gerstner Waves & Fresnel Reflections',
    category: 'Water & Shaders',
    x: 18,
    z: 15,
    color: '#10B981',
    description:
      'Custom GLSL water shader with 3-wave Gerstner displacement, analytical normal perturbation, sky Fresnel reflection, and shoreline foam.',
    cameraOffset: [-14, 6.5, 16],
  },
  {
    id: 'ancient-ruins',
    name: 'Ancient Sun-Dial Colonnade',
    subtitle: 'Cascaded Shadows & God-Ray Shafts',
    category: 'Shadows & God-Rays',
    x: 48,
    z: -36,
    color: '#F59E0B',
    description:
      'Tests cascade shadow maps over the colonnade, additive crepuscular light-shaft cones, and ashlar stone normal mapping.',
    cameraOffset: [-15, 7, 15],
  },
  {
    id: 'whispering-pines',
    name: 'Whispering Pine Wind-Valley',
    subtitle: 'GPU Instanced Foliage & Grass Stress',
    category: 'GPU Instancing',
    x: -52,
    z: -48,
    color: '#22C55E',
    description:
      'Stress-tests hardware InstancedMesh draw call batching across thousands of multi-tier conifers, boulders, and wind-animated grass blades.',
    cameraOffset: [14, 7, 14],
  },
  {
    id: 'crystal-cavern',
    name: 'Prismatic Aether Obelisk',
    subtitle: 'Multi-Light Specular & Emissive Bloom',
    category: 'Dynamic Lighting',
    x: -48,
    z: 42,
    color: '#A855F7',
    description:
      'Tests dynamic multi-point-light PBR specular highlights, emissive crystal refraction, and floating luminescent particle fields.',
    cameraOffset: [13, 6.5, -13],
  },
];

export const WATER_LEVEL = -1.35;

/**
 * Deterministic Open-World Terrain Height Solver (matches go/main.go sampleTerrainHeight)
 */
export function sampleTerrainHeight(x: number, z: number): number {
  const distFromCenter = Math.sqrt(x * x + z * z);

  // Base low-frequency continental ridges
  const nx = x * 0.0065;
  const nz = z * 0.0065;
  let h =
    Math.sin(nx * 1.7 + Math.cos(nz * 1.3)) * 13.5 +
    Math.cos(nx * 3.1 - nz * 2.4) * 6.2 +
    Math.sin((nx + nz) * 5.2) * 2.6 +
    Math.cos(x * 0.045) * Math.sin(z * 0.045) * 0.85;

  // Mountain ring amplification around perimeter
  if (distFromCenter > 92.0) {
    const ringFactor = Math.min((distFromCenter - 92.0) / 110.0, 1.85);
    const ridge = Math.abs(Math.sin(x * 0.022) * Math.cos(z * 0.022)) * 40.0;
    h += ridge * ringFactor;
  }

  // Central Mirror Lake depression around (18, 15)
  const lakeDist = Math.hypot(x - 18.0, z - 15.0);
  if (lakeDist < 48.0) {
    const basin = Math.cos((lakeDist / 48.0) * (Math.PI * 0.5));
    h -= basin * basin * 13.8;
  }

  // Flatten Spawn / PBR Sanctuary Plaza around (-22, -18)
  const sanctuaryDist = Math.hypot(x + 22.0, z + 18.0);
  if (sanctuaryDist < 24.0) {
    const blend = Math.max(0.0, Math.min(1.0, (sanctuaryDist - 11.0) / 13.0));
    const smoothBlend = blend * blend * (3 - 2 * blend);
    const targetHeight = 2.8;
    h = targetHeight * (1.0 - smoothBlend) + h * smoothBlend;
  }

  // Flatten Ancient Ruins Plateau around (48, -36)
  const ruinDist = Math.hypot(x - 48.0, z + 36.0);
  if (ruinDist < 22.0) {
    const blend = Math.max(0.0, Math.min(1.0, (ruinDist - 10.0) / 12.0));
    const smoothBlend = blend * blend * (3 - 2 * blend);
    const targetHeight = 5.6;
    h = targetHeight * (1.0 - smoothBlend) + h * smoothBlend;
  }

  // Flatten Crystal Obelisk Basin around (-48, 42)
  const crystalDist = Math.hypot(x + 48.0, z - 42.0);
  if (crystalDist < 20.0) {
    const blend = Math.max(0.0, Math.min(1.0, (crystalDist - 9.0) / 11.0));
    const smoothBlend = blend * blend * (3 - 2 * blend);
    const targetHeight = 3.5;
    h = targetHeight * (1.0 - smoothBlend) + h * smoothBlend;
  }

  return h;
}

/**
 * Classifies current world coordinates into a named open-world biome
 */
export function classifyBiome(x: number, y: number, z: number): string {
  if (Math.hypot(x + 22, z + 18) < 23) return 'PBR CALIBRATION SANCTUARY';
  if (Math.hypot(x - 18, z - 15) < 44 && y < 2.2) return 'SUNLIT MIRROR LAKE';
  if (Math.hypot(x - 48, z + 36) < 25) return 'ANCIENT SUN-DIAL RUINS';
  if (Math.hypot(x + 48, z - 42) < 24) return 'PRISMATIC CRYSTAL BASIN';
  if (Math.hypot(x + 52, z + 48) < 34) return 'WHISPERING PINE VALLEY';
  if (y > 20.0) return 'HIGHLAND ALPINE PEAKS';
  return 'EMERALD HEARTLAND WILDS';
}

/**
 * Creates the high-resolution tessellated Open-World Terrain Mesh with vertex biome splatting and Sobel PBR maps
 */
export function createOpenWorldTerrainMesh(pbrSet: PBRTextureSet): THREE.Mesh {
  const worldSize = 360;
  const segments = 220;
  const geo = new THREE.PlaneGeometry(worldSize, worldSize, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = sampleTerrainHeight(x, z);
    pos.setY(i, y);
  }

  geo.computeVertexNormals();
  const normals = geo.attributes.normal;

  // Palette in sRGB: these multiply the detail albedo, so they carry the
  // biome colour and must be bright enough to survive linear-space lighting.
  const sandColor = new THREE.Color(0xd9c89b);
  const wetMudColor = new THREE.Color(0x55604f);
  const lushGrassColor = new THREE.Color(0x58a75b);
  const forestGrassColor = new THREE.Color(0x35733d);
  const highlandMossColor = new THREE.Color(0x748a52);
  const cliffRockColor = new THREE.Color(0x82858d);
  const snowPeakColor = new THREE.Color(0xf3f7fa);
  const plazaStoneColor = new THREE.Color(0x9ba1a9);

  const tempColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = normals.getY(i); // 1.0 = flat, < 0.75 = steep slope

    const sanctuaryDist = Math.hypot(x + 22, z + 18);
    const ruinDist = Math.hypot(x - 48, z + 36);

    if (sanctuaryDist < 14.5 || ruinDist < 12.5) {
      tempColor.copy(plazaStoneColor);
    } else if (y < WATER_LEVEL - 1.2) {
      tempColor.copy(wetMudColor);
    } else if (y < WATER_LEVEL + 0.85) {
      const t = (y - (WATER_LEVEL - 1.2)) / 2.05;
      tempColor.lerpColors(wetMudColor, sandColor, Math.max(0, Math.min(1, t)));
    } else if (ny < 0.72) {
      // Steep granite cliff slope
      tempColor.copy(cliffRockColor);
    } else if (y > 24.0) {
      const snowT = Math.min(1, (y - 24.0) / 10.0);
      tempColor.lerpColors(cliffRockColor, snowPeakColor, snowT);
    } else if (y > 13.0) {
      const highT = (y - 13.0) / 11.0;
      tempColor.lerpColors(highlandMossColor, cliffRockColor, highT);
    } else {
      // Varied emerald grass and forest floor
      const noiseFactor = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.5 + 0.5;
      tempColor.lerpColors(forestGrassColor, lushGrassColor, noiseFactor);
    }

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // The Sobel normal map is high-frequency: a strong normalScale made the sun
  // sparkle across the ground like static. Keep it subtle and fully rough.
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: pbrSet.albedo,
    normalMap: pbrSet.normal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: pbrSet.roughness,
    roughness: 1.0,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'OpenWorldTerrain';
  return mesh;
}

/**
 * Custom GLSL Gerstner Wave & Fresnel Reflection Water Shader Mesh
 */
export function createCustomWaterShaderMesh(): {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
} {
  const geo = new THREE.PlaneGeometry(130, 130, 128, 128);
  geo.rotateX(-Math.PI / 2);

  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1d0) },
    uShallowColor: { value: new THREE.Color(0x18b3ae) },
    uDeepColor: { value: new THREE.Color(0x0d4a63) },
    uSkyHorizonColor: { value: new THREE.Color(0x7dd3fc) },
  };

  const vertexShader = `
    uniform float uTime;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying float vWaveHeight;

    void main() {
      vec3 pos = position;
      vec4 worldPosition = modelMatrix * vec4(pos, 1.0);

      // Multi-component Gerstner / Trochoidal waves
      float w1 = sin(worldPosition.x * 0.24 + uTime * 1.8) * 0.14;
      float w2 = cos(worldPosition.z * 0.31 - uTime * 1.45) * 0.11;
      float w3 = sin((worldPosition.x + worldPosition.z) * 0.55 + uTime * 2.5) * 0.05;
      float w4 = cos((worldPosition.x * 0.8 - worldPosition.z * 0.6) - uTime * 3.1) * 0.03;

      float totalWave = w1 + w2 + w3 + w4;
      pos.y += totalWave;
      vWaveHeight = totalWave;

      // Analytical derivatives for smooth specular water normals
      float dx = 0.24 * 0.14 * cos(worldPosition.x * 0.24 + uTime * 1.8)
               + 0.55 * 0.05 * cos((worldPosition.x + worldPosition.z) * 0.55 + uTime * 2.5)
               - 0.8 * 0.03 * sin((worldPosition.x * 0.8 - worldPosition.z * 0.6) - uTime * 3.1);

      float dz = -0.31 * 0.11 * sin(worldPosition.z * 0.31 - uTime * 1.45)
               + 0.55 * 0.05 * cos((worldPosition.x + worldPosition.z) * 0.55 + uTime * 2.5)
               + 0.6 * 0.03 * sin((worldPosition.x * 0.8 - worldPosition.z * 0.6) - uTime * 3.1);

      vNormal = normalize(vec3(-dx * 2.4, 1.0, -dz * 2.4));
      vec4 displacedWorld = modelMatrix * vec4(pos, 1.0);
      vWorldPos = displacedWorld.xyz;

      gl_Position = projectionMatrix * viewMatrix * displacedWorld;
    }
  `;

  const fragmentShader = `
    uniform float uTime;
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;
    uniform vec3 uShallowColor;
    uniform vec3 uDeepColor;
    uniform vec3 uSkyHorizonColor;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying float vWaveHeight;

    void main() {
      vec3 viewDir = normalize(cameraPosition - vWorldPos);

      // High-frequency micro ripple perturbation (kept subtle: strong ripples
      // turned the specular highlight into white static across the lake)
      float micro1 = sin(vWorldPos.x * 2.1 + uTime * 3.0) * cos(vWorldPos.z * 2.1 - uTime * 2.6) * 0.025;
      vec3 N = normalize(vNormal + vec3(micro1, 0.0, -micro1));

      // Schlick Fresnel approximation
      float cosTheta = max(dot(viewDir, N), 0.0);
      float fresnel = pow(1.0 - cosTheta, 4.0) * 0.85 + 0.08;

      // Radial lake depth gradient from lake center (18, 15)
      float distFromLakeCenter = length(vWorldPos.xz - vec2(18.0, 15.0));
      float shallowMask = clamp(distFromLakeCenter / 40.0, 0.0, 1.0);
      vec3 waterBase = mix(uDeepColor, uShallowColor, pow(shallowMask, 1.4));

      // Mix water volume color with reflected sky horizon via Fresnel
      vec3 reflectedColor = mix(waterBase, uSkyHorizonColor, fresnel);

      // Blinn-Phong sun specular glint path
      vec3 halfVec = normalize(uSunDirection + viewDir);
      float specAngle = max(dot(N, halfVec), 0.0);
      float specular = pow(specAngle, 220.0) * 1.5 + pow(specAngle, 40.0) * 0.18;

      // Crest foam only on the very tops of the tallest waves
      float crestFoam = smoothstep(0.27, 0.34, vWaveHeight) * 0.16;

      vec3 finalColor = reflectedColor + uSunColor * specular + vec3(crestFoam);

      gl_FragColor = vec4(finalColor, 0.88);
    }
  `;

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(18, WATER_LEVEL, 15);
  mesh.name = 'MirrorLakeWater';
  return { mesh, uniforms };
}

/**
 * Custom Atmospheric Scattering Sky Dome & Dynamic Solar Disc Shader
 */
export function createAtmosphericSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
} {
  const geo = new THREE.SphereGeometry(280, 48, 24);
  const uniforms: Record<string, THREE.IUniform> = {
    uSunDirection: { value: new THREE.Vector3(0.5, 0.4, 0.3).normalize() },
    uZenithColor: { value: new THREE.Color(0x0f2c59) },
    uHorizonColor: { value: new THREE.Color(0xe07a5f) },
    uSunColor: { value: new THREE.Color(0xffdfa0) },
    uNightFactor: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const vertexShader = `
    varying vec3 vWorldDirection;
    void main() {
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldDirection = normalize(position);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `;

  const fragmentShader = `
    uniform vec3 uSunDirection;
    uniform vec3 uZenithColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uSunColor;
    uniform float uNightFactor;
    uniform float uTime;

    varying vec3 vWorldDirection;

    // Procedural starfield hash
    float starHash(vec3 p) {
      p = fract(p * vec3(443.897, 441.423, 437.195));
      p += dot(p, p.yzx + 19.19);
      return fract((p.x + p.y) * p.z);
    }

    void main() {
      vec3 dir = normalize(vWorldDirection);
      float elevation = clamp(dir.y, 0.0, 1.0);

      // Rayleigh horizon-to-zenith gradient
      vec3 sky = mix(uHorizonColor, uZenithColor, pow(elevation, 0.52));

      // Mie scattering glow around solar disc
      float sunDot = max(dot(dir, normalize(uSunDirection)), 0.0);
      float mieHalo = pow(sunDot, 8.0) * 0.45 + pow(sunDot, 64.0) * 0.65;
      float sunDisc = smoothstep(0.9982, 0.9994, sunDot);

      sky += uSunColor * (mieHalo + sunDisc * 2.5);

      // Subtle procedural volumetric cirrus clouds
      if (dir.y > 0.03) {
        vec2 cloudUV = dir.xz / (dir.y + 0.18) * 1.8 + vec2(uTime * 0.012, uTime * 0.006);
        float c1 = sin(cloudUV.x * 2.5 + cos(cloudUV.y * 2.1)) * 0.5 + 0.5;
        float c2 = cos(cloudUV.x * 5.2 - sin(cloudUV.y * 4.7)) * 0.5 + 0.5;
        float cloudMask = smoothstep(0.58, 0.88, c1 * 0.65 + c2 * 0.35) * smoothstep(0.03, 0.25, dir.y);
        vec3 cloudColor = mix(uHorizonColor * 1.15, uSunColor, 0.35);
        sky = mix(sky, cloudColor, cloudMask * 0.32 * (1.0 - uNightFactor * 0.7));
      }

      // Twinkling stars & aurora at night
      if (uNightFactor > 0.05 && dir.y > 0.05) {
        vec3 starGrid = floor(dir * 260.0);
        float s = starHash(starGrid);
        if (s > 0.9965) {
          float twinkle = sin(uTime * 3.5 + s * 100.0) * 0.4 + 0.6;
          sky += vec3(0.85, 0.92, 1.0) * twinkle * uNightFactor * smoothstep(0.05, 0.35, dir.y);
        }
      }

      gl_FragColor = vec4(sky, 1.0);
    }
  `;

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'AtmosphericSkyDome';
  return { mesh, uniforms };
}
