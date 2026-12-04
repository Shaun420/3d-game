import * as THREE from 'three';

export interface PBRTextureSet {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

// Fast deterministic 2D value noise for texture synthesis
function hash2D(x: number, y: number, seed = 1337): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, seed = 1337): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, octaves = 4, seed = 1337): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(x * freq, y * freq, seed + i * 71);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

/**
 * Converts a 2D heightfield array [size x size] into a Tangent-Space Normal Map & Roughness Map
 * using a Sobel filter for crisp 3D surface micro-relief.
 */
function buildNormalAndRoughnessFromHeight(
  heightField: Float32Array,
  size: number,
  normalStrength: number,
  baseRoughness: number,
  roughnessContrast: number,
  anisotropy: number
): { normal: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const normCtx = normCanvas.getContext('2d')!;
  const normImg = normCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(size, size);

  const sampleH = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heightField[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Sobel operator
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;
      const dZ = 1.0;

      const invLen = 1.0 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);
      const nx = Math.floor(((dX * invLen) * 0.5 + 0.5) * 255);
      const ny = Math.floor(((-dY * invLen) * 0.5 + 0.5) * 255);
      const nz = Math.floor(((dZ * invLen) * 0.5 + 0.5) * 255);

      const idx = (y * size + x) * 4;
      normImg.data[idx] = nx;
      normImg.data[idx + 1] = ny;
      normImg.data[idx + 2] = nz;
      normImg.data[idx + 3] = 255;

      const hVal = heightField[y * size + x];
      const roughVal = Math.max(
        18,
        Math.min(250, Math.floor((baseRoughness + (1.0 - hVal) * roughnessContrast) * 255))
      );
      roughImg.data[idx] = roughVal;
      roughImg.data[idx + 1] = roughVal;
      roughImg.data[idx + 2] = roughVal;
      roughImg.data[idx + 3] = 255;
    }
  }

  normCtx.putImageData(normImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const normal = new THREE.CanvasTexture(normCanvas);
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.RepeatWrapping;
  normal.anisotropy = anisotropy;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = anisotropy;

  return { normal, roughness };
}

/**
 * Generates Ancient Carved Stone & Mossy Ruin Masonry PBR Texture Set
 */
export function createAncientStonePBR(anisotropy = 8): PBRTextureSet {
  const size = 512; // native resolution of the synthesised maps
  const ref = size / 256; // keeps the masonry pattern at its original world scale
  const heightField = new Float32Array(size * size);
  const albCanvas = document.createElement('canvas');
  albCanvas.width = size;
  albCanvas.height = size;
  const albCtx = albCanvas.getContext('2d')!;
  const albImg = albCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Ashlar stone block pattern with staggered mortar joints
      // (evaluated in 256-reference space so the pattern keeps its scale)
      const px = x / ref;
      const py = y / ref;
      const row = Math.floor(py / 32);
      const offsetX = (row % 2) * 32;
      const bx = (px + offsetX) % 64;
      const by = py % 32;

      const mortarDist = Math.min(bx, 64 - bx, by, 32 - by);
      const mortarMask = Math.min(1.0, mortarDist / 3.5);

      const n1 = fbm2D(px * 0.08, py * 0.08, 4, 404);
      const micro = fbm2D(x * 0.35, y * 0.35, 3, 909);
      const mossNoise = fbm2D(px * 0.05, py * 0.05, 3, 777);

      const h = mortarMask * (0.55 + n1 * 0.3 + micro * 0.15);
      heightField[y * size + x] = h;

      // Color blend: weathered warm limestone + deep crevices + mossy veins
      const mossFactor = mortarMask < 0.45 && mossNoise > 0.52 ? 0.65 : Math.max(0, (mossNoise - 0.66) * 1.8);
      const stoneBase = 92 + h * 78 + (row % 3) * 6;

      const r = Math.floor(stoneBase * (1 - mossFactor) + 52 * mossFactor);
      const g = Math.floor((stoneBase - 4) * (1 - mossFactor) + 98 * mossFactor);
      const b = Math.floor((stoneBase - 12) * (1 - mossFactor) + 46 * mossFactor);

      const idx = (y * size + x) * 4;
      albImg.data[idx] = Math.max(20, Math.min(245, r));
      albImg.data[idx + 1] = Math.max(20, Math.min(245, g));
      albImg.data[idx + 2] = Math.max(20, Math.min(245, b));
      albImg.data[idx + 3] = 255;
    }
  }

  albCtx.putImageData(albImg, 0, 0);
  const albedo = new THREE.CanvasTexture(albCanvas);
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = anisotropy;

  const { normal, roughness } = buildNormalAndRoughnessFromHeight(
    heightField,
    size,
    3.6,
    0.55,
    0.38,
    anisotropy
  );

  return { albedo, normal, roughness };
}

/**
 * Generates High-Detail Alpine Terrain & Cliff Rock PBR Texture Set
 */
export function createTerrainDetailPBR(anisotropy = 8): PBRTextureSet {
  const size = 512; // native resolution of the synthesised maps
  const heightField = new Float32Array(size * size);
  const albCanvas = document.createElement('canvas');
  albCanvas.width = size;
  albCanvas.height = size;
  const albCtx = albCanvas.getContext('2d')!;
  const albImg = albCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = fbm2D(x * 0.06, y * 0.06, 4, 101);
      const ridge = 1.0 - Math.abs(fbm2D(x * 0.14, y * 0.14, 3, 202) * 2.0 - 1.0);
      const micro = fbm2D(x * 0.4, y * 0.4, 2, 303);

      const h = n1 * 0.5 + ridge * 0.35 + micro * 0.15;
      heightField[y * size + x] = h;

      // Subtle neutral detail modulation so vertex biome colors shine through
      const shade = Math.floor(195 + (h - 0.5) * 90);
      const idx = (y * size + x) * 4;
      albImg.data[idx] = Math.max(120, Math.min(255, shade));
      albImg.data[idx + 1] = Math.max(120, Math.min(255, shade + 4));
      albImg.data[idx + 2] = Math.max(120, Math.min(255, shade - 4));
      albImg.data[idx + 3] = 255;
    }
  }

  albCtx.putImageData(albImg, 0, 0);
  const albedo = new THREE.CanvasTexture(albCanvas);
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(36, 36);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = anisotropy;

  const { normal, roughness } = buildNormalAndRoughnessFromHeight(
    heightField,
    size,
    2.8,
    0.62,
    0.32,
    anisotropy
  );
  normal.repeat.set(36, 36);
  roughness.repeat.set(36, 36);

  return { albedo, normal, roughness };
}

/**
 * Generates Procedural HDR-Style Sky & Mountain Reflection Environment Map for PMREMGenerator
 */
export function createProceduralEnvMap(
  renderer: THREE.WebGLRenderer,
  timeOfDay: number
): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Compute sky palette from timeOfDay (0..24)
  const solarAngle = ((timeOfDay - 6.0) / 24.0) * Math.PI * 2.0;
  const sunElev = Math.sin(solarAngle);

  let zenithColor = new THREE.Color(0x1b4f9c);
  let horizonColor = new THREE.Color(0x8ecae6);
  let groundColor = new THREE.Color(0x1d2d24);
  let sunColor = new THREE.Color(0xfff4d6);

  if (sunElev < -0.1) {
    // Night
    zenithColor.setHex(0x050814);
    horizonColor.setHex(0x0f1e36);
    groundColor.setHex(0x080c12);
    sunColor.setHex(0x6495ed);
  } else if (sunElev < 0.28) {
    // Golden hour / Sunrise / Sunset
    zenithColor.setHex(0x1f3463);
    horizonColor.setHex(0xf48c42);
    groundColor.setHex(0x28201e);
    sunColor.setHex(0xffb74d);
  }

  const skyGeo = new THREE.SphereGeometry(60, 32, 16);
  const posAttr = skyGeo.attributes.position;
  const colors: number[] = [];

  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i) / 60.0;
    const c = new THREE.Color();
    if (y >= 0) {
      c.lerpColors(horizonColor, zenithColor, Math.pow(y, 0.55));
    } else {
      c.lerpColors(horizonColor, groundColor, Math.min(1, Math.abs(y) * 2.5));
    }
    colors.push(c.r, c.g, c.b);
  }

  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Add bright sun orb into envScene so metallic objects reflect crisp specular sun highlights
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: sunColor })
  );
  sunMesh.position.set(
    Math.cos(solarAngle) * 45,
    Math.max(-20, sunElev * 45),
    Math.sin(solarAngle * 0.7) * 30
  );
  envScene.add(sunMesh);

  const envRT = pmremGenerator.fromScene(envScene, 0.02);
  pmremGenerator.dispose();
  skyGeo.dispose();
  skyMat.dispose();

  return envRT.texture;
}
