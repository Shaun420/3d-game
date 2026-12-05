import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PBRTextureSet } from './pbrGenerator';
import { sampleTerrainHeight, WATER_LEVEL, WORLD_LANDMARKS } from './worldTerrain';
import { goWasmBridge } from './wasmKernel';

export interface OnlineAssetEntry {
  id: string;
  name: string;
  category: string;
  license: string;
  source: string;
  url: string;
  polyCount: number;
  status: 'loaded' | 'loading' | 'procedural-ready' | 'error';
  worldLocation: [number, number, number];
}

export const INITIAL_ONLINE_ASSETS: OnlineAssetEntry[] = [
  {
    id: 'khronos-helmet',
    name: 'Khronos Damaged Sci-Fi Helmet',
    category: 'Hero PBR Benchmark (glTF 2.0)',
    license: 'CC-BY 4.0 — Khronos glTF-Sample-Models (verify in repo)',
    source: 'KhronosGroup / Three.js Official CDN',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/DamagedHelmet/glTF/DamagedHelmet.gltf',
    polyCount: 14556,
    status: 'loading',
    worldLocation: [-22, 5.2, -18],
  },
  {
    id: 'flamingo-flock',
    name: 'Soaring Flamingo Flock (Morph GLB)',
    category: 'Animated Wildlife (GLB)',
    license: 'three.js examples — see repo LICENSE (mixed sources)',
    source: 'Three.js Examples CDN',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Flamingo.glb',
    polyCount: 3720,
    status: 'loading',
    worldLocation: [18, 12.0, 15],
  },
  {
    id: 'parrot-flock',
    name: 'Emerald Lake Macaw Gliders (GLB)',
    category: 'Animated Wildlife (GLB)',
    license: 'three.js examples — see repo LICENSE (mixed sources)',
    source: 'Three.js Examples CDN',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Parrot.glb',
    polyCount: 2360,
    status: 'loading',
    worldLocation: [10, 10.5, 8],
  },
  {
    id: 'horse-statue',
    name: 'Ancient Bronze Courser Monument',
    category: 'Landmark Sculpture (GLB)',
    license: 'three.js examples — see repo LICENSE (mixed sources)',
    source: 'Three.js Examples CDN',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Horse.glb',
    polyCount: 3120,
    status: 'loading',
    worldLocation: [48, 6.2, -36],
  },
  {
    id: 'sobel-pbr-suite',
    name: 'In-Engine 512² Sobel PBR Texture Suite',
    category: 'Procedural Normal + Roughness Maps',
    license: 'CC0 Public Domain (Synthesized)',
    source: 'Aetheria Go/WebGL PBR Synthesizer',
    url: 'internal://sobel-pbr-pipeline',
    polyCount: 148000,
    status: 'loaded',
    worldLocation: [-22, 3.0, -18],
  },
];

export interface AnimatedWorldHandles {
  heroPedestalObject: THREE.Object3D;
  astrolabeGroup: THREE.Group;
  crystalCore: THREE.Mesh;
  orbitingLightsGroup: THREE.Group;
  godRaysGroup: THREE.Group;
  beaconPillars: THREE.Mesh[];
  birdMixers: THREE.AnimationMixer[];
  birdNodes: { mesh: THREE.Object3D; radius: number; speed: number; phase: number; baseY: number }[];
  fireflies: THREE.Points;
  foliageGroup: THREE.Group;
  activeInstanceCount: number;
  rebuildFoliage: (densityMultiplier: number) => number;
  spawnOnlineAssetAtSanctuary: (url: string, label: string) => Promise<boolean>;
  /** Update sun-aligned crepuscular light shafts each frame. */
  updateGodRays: (sunDir: THREE.Vector3, sunElev: number, elapsedSec: number) => void;
}

/**
 * Builds the Player Explorer Avatar (3rd-person futuristic Aether Ranger)
 */
export function createExplorerAvatar(): {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
} {
  const root = new THREE.Group();
  root.name = 'ExplorerAvatar';

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.78,
    roughness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveIntensity: 1.4,
    metalness: 0.2,
    roughness: 0.1,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.7,
    metalness: 0.1,
  });

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.55, 8, 16), armorMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  root.add(torso);

  // Glowing Aether Backpack Core
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.2), armorMat);
  pack.position.set(0, 1.2, -0.22);
  pack.castShadow = true;
  root.add(pack);

  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 12, 24), accentMat);
  coreRing.position.set(0, 1.2, -0.33);
  coreRing.rotation.x = Math.PI / 2;
  root.add(coreRing);

  // Helmet & Visor
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 20), armorMat);
  head.position.y = 1.72;
  head.castShadow = true;
  root.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.18), accentMat);
  visor.position.set(0, 1.73, 0.14);
  root.add(visor);

  // Subtle Scarf / Cape
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.75, 0.04), capeMat);
  cape.position.set(0, 0.92, -0.28);
  cape.rotation.x = 0.16;
  root.add(cape);

  // Limbs
  const limbGeo = new THREE.CapsuleGeometry(0.09, 0.45, 6, 12);
  const leftLeg = new THREE.Mesh(limbGeo, armorMat);
  leftLeg.position.set(-0.14, 0.42, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(limbGeo, armorMat);
  rightLeg.position.set(0.14, 0.42, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  const leftArm = new THREE.Mesh(limbGeo, armorMat);
  leftArm.position.set(-0.36, 1.15, 0);
  leftArm.castShadow = true;
  root.add(leftArm);

  const rightArm = new THREE.Mesh(limbGeo, armorMat);
  rightArm.position.set(0.36, 1.15, 0);
  rightArm.castShadow = true;
  root.add(rightArm);

  return { root, leftLeg, rightLeg, leftArm, rightArm };
}

/**
 * Populates the entire 3D Open World with architectural landmarks, PBR calibration spheres,
 * additive light-shaft cones, dynamic crystal lights, instanced foliage, and
 * online glTF assets streamed from their source repositories.
 */
export function populateOpenWorld(
  scene: THREE.Scene,
  stonePBR: PBRTextureSet,
  onAssetStatusChange: (id: string, status: OnlineAssetEntry['status']) => void
): AnimatedWorldHandles {
  const gltfLoader = new GLTFLoader();
  const birdMixers: THREE.AnimationMixer[] = [];
  const birdNodes: {
    mesh: THREE.Object3D;
    radius: number;
    speed: number;
    phase: number;
    baseY: number;
  }[] = [];
  const beaconPillars: THREE.Mesh[] = [];

  // ============================================================================
  // 1. PBR CALIBRATION SANCTUARY (-22, -18)
  // ============================================================================
  const sanctuaryX = -22;
  const sanctuaryZ = -18;
  const sanctuaryY = sampleTerrainHeight(sanctuaryX, sanctuaryZ);
  const sanctuaryGroup = new THREE.Group();
  sanctuaryGroup.position.set(sanctuaryX, sanctuaryY, sanctuaryZ);
  scene.add(sanctuaryGroup);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePBR.albedo,
    normalMap: stonePBR.normal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: stonePBR.roughness,
    roughness: 0.9,
    metalness: 0.0,
  });

  // Circular Sanctuary Dais Platform
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 13.5, 0.5, 48), stoneMat);
  dais1.position.y = 0.25;
  dais1.receiveShadow = true;
  dais1.castShadow = true;
  sanctuaryGroup.add(dais1);

  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.45, 48), stoneMat);
  dais2.position.y = 0.7;
  dais2.receiveShadow = true;
  dais2.castShadow = true;
  sanctuaryGroup.add(dais2);

  // Central Hero Pedestal for Khronos DamagedHelmet.gltf
  const centerPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.75, 1.6, 32), stoneMat);
  centerPedestal.position.y = 1.7;
  centerPedestal.castShadow = true;
  centerPedestal.receiveShadow = true;
  sanctuaryGroup.add(centerPedestal);

  // Glowing Cyan Halo Ring on Pedestal
  const pedestalRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.045, 16, 48),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff })
  );
  pedestalRing.rotation.x = Math.PI / 2;
  pedestalRing.position.y = 2.52;
  sanctuaryGroup.add(pedestalRing);

  // High-Poly Procedural Fallback / Companion Hero Artifact on Pedestal
  const heroPedestalObject = new THREE.Group();
  heroPedestalObject.position.set(0, 3.85, 0);
  sanctuaryGroup.add(heroPedestalObject);

  const fallbackKnot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.85, 0.26, 128, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  fallbackKnot.castShadow = true;
  fallbackKnot.receiveShadow = true;
  heroPedestalObject.add(fallbackKnot);

  // Stream the Khronos DamagedHelmet glTF sample (CC-BY 4.0, see its LICENSE).
  gltfLoader.load(
    INITIAL_ONLINE_ASSETS[0].url,
    (gltf) => {
      heroPedestalObject.clear();
      const model = gltf.scene;
      model.scale.set(1.35, 1.35, 1.35);
      model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      heroPedestalObject.add(model);
      onAssetStatusChange('khronos-helmet', 'loaded');
    },
    undefined,
    () => {
      // Keep the ultra-high-poly TorusKnot Physical shader artifact if offline
      onAssetStatusChange('khronos-helmet', 'procedural-ready');
    }
  );

  // Semicircle of 7 LookDev PBR Calibration Spheres (Metallic / Roughness / Clearcoat / Normal)
  const calibrationSpecs = [
    { name: 'Mirror Chrome', color: 0xffffff, metal: 1.0, rough: 0.02, clearcoat: 0.0 },
    { name: 'Solar Gold', color: 0xffc857, metal: 1.0, rough: 0.16, clearcoat: 0.2 },
    { name: 'Clearcoat Ruby', color: 0xd90429, metal: 0.15, rough: 0.22, clearcoat: 1.0 },
    { name: 'Brushed Cobalt', color: 0x2563eb, metal: 0.88, rough: 0.34, clearcoat: 0.0 },
    { name: 'Satin Copper', color: 0xe07a5f, metal: 0.95, rough: 0.45, clearcoat: 0.0 },
    { name: 'Jade Ceramic', color: 0x10b981, metal: 0.05, rough: 0.12, clearcoat: 0.9 },
    { name: 'Matte Obsidian', color: 0x1e293b, metal: 0.1, rough: 0.88, clearcoat: 0.0 },
  ];

  const sphereGeo = new THREE.SphereGeometry(0.75, 48, 48);
  const subPedestalGeo = new THREE.CylinderGeometry(0.65, 0.8, 1.2, 24);

  calibrationSpecs.forEach((spec, idx) => {
    const angle = ((idx - 3) / 6) * Math.PI * 0.85 + Math.PI;
    const radius = 6.8;
    const sx = Math.sin(angle) * radius;
    const sz = Math.cos(angle) * radius;

    const ped = new THREE.Mesh(subPedestalGeo, stoneMat);
    ped.position.set(sx, 1.45, sz);
    ped.castShadow = true;
    ped.receiveShadow = true;
    sanctuaryGroup.add(ped);

    const sphereMat = new THREE.MeshPhysicalMaterial({
      color: spec.color,
      metalness: spec.metal,
      roughness: spec.rough,
      clearcoat: spec.clearcoat,
      clearcoatRoughness: 0.05,
      normalMap: idx === 4 ? stonePBR.normal : null,
    });

    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphere.position.set(sx, 2.85, sz);
    sphere.castShadow = true;
    sphere.receiveShadow = true;
    sanctuaryGroup.add(sphere);
  });

  // ============================================================================
  // 2. ANCIENT SUN-DIAL RUINS & VOLUMETRIC GOD-RAYS (48, -36)
  // ============================================================================
  const ruinX = 48;
  const ruinZ = -36;
  const ruinY = sampleTerrainHeight(ruinX, ruinZ);
  const ruinsGroup = new THREE.Group();
  ruinsGroup.position.set(ruinX, ruinY, ruinZ);
  scene.add(ruinsGroup);

  const ruinFloor = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.5, 0.6, 36), stoneMat);
  ruinFloor.position.y = 0.3;
  ruinFloor.receiveShadow = true;
  ruinsGroup.add(ruinFloor);

  // Ring of 10 Classical Fluted Columns & Broken Arch Lintels
  const colGeo = new THREE.CylinderGeometry(0.62, 0.72, 7.2, 20);
  const capGeo = new THREE.BoxGeometry(1.7, 0.55, 1.7);
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const cx = Math.cos(angle) * 9.5;
    const cz = Math.sin(angle) * 9.5;
    const isBroken = i === 3 || i === 7;
    const heightScale = isBroken ? 0.55 : 1.0;

    const col = new THREE.Mesh(colGeo, stoneMat);
    col.scale.y = heightScale;
    col.position.set(cx, 0.6 + 3.6 * heightScale, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    ruinsGroup.add(col);

    if (!isBroken) {
      const cap = new THREE.Mesh(capGeo, stoneMat);
      cap.position.set(cx, 7.9, cz);
      cap.rotation.y = -angle;
      cap.castShadow = true;
      ruinsGroup.add(cap);
    }
  }

  // Rotating Golden Celestial Astrolabe in Ruin Center
  const astrolabeGroup = new THREE.Group();
  astrolabeGroup.position.set(0, 4.2, 0);
  ruinsGroup.add(astrolabeGroup);

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    metalness: 0.95,
    roughness: 0.15,
    clearcoat: 0.6,
  });

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.1, 16, 48), goldMat);
  ring1.castShadow = true;
  astrolabeGroup.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 16, 48), goldMat);
  ring2.rotation.x = Math.PI / 3;
  ring2.castShadow = true;
  astrolabeGroup.add(ring2);

  const sunCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 1),
    new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
    })
  );
  astrolabeGroup.add(sunCore);

  // Stream the three.js example Horse.glb monument (license: see repo).
  gltfLoader.load(
    INITIAL_ONLINE_ASSETS[3].url,
    (gltf) => {
      const horse = gltf.scene;
      horse.scale.set(0.018, 0.018, 0.018);
      horse.position.set(4.5, 0.6, 3.2);
      horse.rotation.y = -Math.PI * 0.75;
      horse.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).material = goldMat;
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      ruinsGroup.add(horse);
      onAssetStatusChange('horse-statue', 'loaded');
    },
    undefined,
    () => {
      onAssetStatusChange('horse-statue', 'procedural-ready');
    }
  );

  // Additive crepuscular light-shaft cones (geometric, not raymarched)
  // CPU-optimal volumetric light scattering: static cones re-oriented each frame
  // to stream from the sun direction, with opacity modulated by sun elevation.
  // Strong at dawn/dusk (low sun), weak at noon, off at night.
  const godRaysGroup = new THREE.Group();
  godRaysGroup.position.set(ruinX, ruinY + 7.5, ruinZ);
  scene.add(godRaysGroup);

  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xffe8b0,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Ray cones: wider at top, narrow at base, open end faces the sun.
  // CylinderGeometry(radiusTop, radiusBottom, height) with open-ended=true
  // so the wide end points toward the sun and the narrow end occludes near ruins.
  const rayCones: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const rayCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 4.0, 22, 14, 1, true),
      rayMat
    );
    rayCone.position.set(
      (i - 2.5) * 3.4,
      -1.0,
      (i % 2) * 3.0 - 1.5
    );
    rayCone.rotation.z = -0.4 + (i % 3) * 0.15;
    rayCone.rotation.x = 0.2 + (i % 2) * 0.1;
    godRaysGroup.add(rayCone);
    rayCones.push(rayCone);
  }

  /**
   * Update god-ray light scattering each frame.
   * Called from the render loop alongside updateSkyAndSunForTimeOfDay.
   * - Rotates the shaft group to align with sun direction (shafts stream from sun)
   * - Modulates opacity by sun elevation: strong at low angles (dawn/dusk),
   *   weak at noon, off at night
   * - Slow subtle sway for organic feel without per-vertex cost
   */
  function updateGodRays(
    sunDir: THREE.Vector3,
    sunElev: number,
    elapsedSec: number
  ): void {
    // Night cutoff: sun below horizon -> no shafts
    const night = sunElev < -10.0;
    const day = sunElev > 10.0;

    // Intensity: bell curve around dawn/dusk (|elev| ~ 5-15 deg), zero at noon/night
    const elev = Math.abs(sunElev);
    let intensity = 0.0;
    if (!night && !day) {
      // Peak around +/-10 deg elevation, falloff toward zenith and horizon
      intensity = Math.max(0.0, 1.0 - Math.abs(elev - 10.0) / 25.0);
    }
    // Slight pulse over time
    const pulse = 0.75 + 0.25 * Math.sin(elapsedSec * 1.1);

    rayMat.opacity = intensity * pulse * 0.035;

    // Align shaft group so cones point from sun direction through the scene.
    // sunDir points from scene toward sun; shafts should extend away from sun.
    const shaftDir = sunDir.clone().negate();
    // Point local +Y of the group toward shaftDir
    godRaysGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), shaftDir);

    // Subtle per-cone sway for organic volumetric feel
    const sway = Math.sin(elapsedSec * 0.7) * 0.08;
    rayCones.forEach((cone, i) => {
      cone.rotation.z = -0.4 + (i % 3) * 0.15 + sway * (i % 2 ? 1 : -1);
      cone.rotation.x = 0.2 + (i % 2) * 0.1 + sway * 0.5;
    });
  }

  // ============================================================================
  // 3. MIRROR LAKE PAVILION & SOARING EXAMPLE WILDLIFE (18, 15)
  // ============================================================================
  const lakeX = 18;
  const lakeZ = 15;
  const pavilionGroup = new THREE.Group();
  pavilionGroup.position.set(lakeX, WATER_LEVEL, lakeZ);
  scene.add(pavilionGroup);

  const marbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 0.5,
  });

  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 1.2, 8), marbleMat);
  pavBase.position.y = 0.4;
  pavBase.receiveShadow = true;
  pavBase.castShadow = true;
  pavilionGroup.add(pavBase);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.2, 16), marbleMat);
    pillar.position.set(Math.cos(a) * 4.1, 3.1, Math.sin(a) * 4.1);
    pillar.castShadow = true;
    pavilionGroup.add(pillar);
  }

  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.6, 8), stoneMat);
  pavRoof.position.y = 6.4;
  pavRoof.castShadow = true;
  pavilionGroup.add(pavRoof);

  // Stream three.js example animated Flamingo/Parrot flocks over the lake
  const loadBirdFlock = (
    assetIdx: number,
    assetId: string,
    count: number,
    baseRadius: number,
    baseY: number
  ) => {
    gltfLoader.load(
      INITIAL_ONLINE_ASSETS[assetIdx].url,
      (gltf) => {
        for (let i = 0; i < count; i++) {
          const bird = gltf.scene.clone();
          bird.scale.set(0.032, 0.032, 0.032);
          bird.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              c.castShadow = true;
            }
          });
          scene.add(bird);

          if (gltf.animations && gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(bird);
            const action = mixer.clipAction(gltf.animations[0]);
            action.startAt(i * 0.35);
            action.play();
            birdMixers.push(mixer);
          }

          birdNodes.push({
            mesh: bird,
            radius: baseRadius + i * 4.5,
            speed: 0.32 + i * 0.04,
            phase: (i / count) * Math.PI * 2,
            baseY: baseY + i * 1.4,
          });
        }
        onAssetStatusChange(assetId, 'loaded');
      },
      undefined,
      () => {
        onAssetStatusChange(assetId, 'procedural-ready');
      }
    );
  };

  loadBirdFlock(1, 'flamingo-flock', 3, 22, 14);
  loadBirdFlock(2, 'parrot-flock', 2, 15, 11);

  // ============================================================================
  // 4. PRISMATIC CRYSTAL OBELISK & MULTI-LIGHT BASIN (-48, 42)
  // ============================================================================
  const crysX = -48;
  const crysZ = 42;
  const crysY = sampleTerrainHeight(crysX, crysZ);
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(crysX, crysY, crysZ);
  scene.add(crystalGroup);

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xa855f7,
    emissive: 0x6b21a8,
    emissiveIntensity: 0.9,
    metalness: 0.15,
    roughness: 0.06,
    clearcoat: 1.0,
    transmission: 0.45,
    thickness: 1.5,
  });

  const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), crystalMat);
  crystalCore.scale.set(0.75, 2.3, 0.75);
  crystalCore.position.y = 5.5;
  crystalCore.castShadow = true;
  crystalGroup.add(crystalCore);

  // Surrounding shard clusters
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const dist = 4.8 + (i % 2) * 1.8;
    const shard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.75, 3.8, 6), crystalMat);
    shard.position.set(Math.cos(angle) * dist, 1.6, Math.sin(angle) * dist);
    shard.rotation.z = (Math.random() - 0.5) * 0.45;
    shard.rotation.x = (Math.random() - 0.5) * 0.45;
    shard.castShadow = true;
    crystalGroup.add(shard);
  }

  // Orbiting Dynamic Point Lights
  const orbitingLightsGroup = new THREE.Group();
  orbitingLightsGroup.position.set(crysX, crysY + 4.2, crysZ);
  scene.add(orbitingLightsGroup);

  const lightColors = [0x00f0ff, 0xa855f7, 0x10b981];
  lightColors.forEach((hex, idx) => {
    const a = (idx / 3) * Math.PI * 2;
    const ptLight = new THREE.PointLight(hex, 28, 24, 1.5);
    ptLight.position.set(Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5);
    orbitingLightsGroup.add(ptLight);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshBasicMaterial({ color: hex })
    );
    orb.position.copy(ptLight.position);
    orbitingLightsGroup.add(orb);
  });

  // ============================================================================
  // 5. LANDMARK TELEMETRY BEACONS (Subtle vertical holographic markers)
  // ============================================================================
  WORLD_LANDMARKS.forEach((lm) => {
    const ly = sampleTerrainHeight(lm.x, lm.z);
    const ringGeo = new THREE.RingGeometry(1.6, 1.9, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: lm.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    });
    const markerRing = new THREE.Mesh(ringGeo, ringMat);
    markerRing.position.set(lm.x, Math.max(ly + 0.15, WATER_LEVEL + 0.2), lm.z);
    scene.add(markerRing);
    beaconPillars.push(markerRing);
  });

  // ============================================================================
  // 6. ATMOSPHERIC LUMINESCENT PARTICLES / POLLEN / FIREFLIES
  // ============================================================================
  const particleCount = 650;
  const pPositions = new Float32Array(particleCount * 3);
  const pColors = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const px = (Math.random() - 0.5) * 220;
    const pz = (Math.random() - 0.5) * 220;
    const py = Math.max(WATER_LEVEL + 1.0, sampleTerrainHeight(px, pz)) + 0.8 + Math.random() * 14.0;
    pPositions[i * 3] = px;
    pPositions[i * 3 + 1] = py;
    pPositions[i * 3 + 2] = pz;

    const c = new THREE.Color().setHSL(0.48 + Math.random() * 0.18, 0.9, 0.7);
    pColors[i * 3] = c.r;
    pColors[i * 3 + 1] = c.g;
    pColors[i * 3 + 2] = c.b;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
  const particleMat = new THREE.PointsMaterial({
    size: 0.38,
    vertexColors: true,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(particleGeo, particleMat);
  scene.add(fireflies);

  // ============================================================================
  // 7. HARDWARE GPU-INSTANCED FOREST, ROCKS & GRASS (Scalable Density!)
  // ============================================================================
  const foliageGroup = new THREE.Group();
  foliageGroup.name = 'InstancedFoliageGroup';
  scene.add(foliageGroup);

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 2.4, 7);
  trunkGeo.translate(0, 1.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 });

  const pineCrownGeo = new THREE.ConeGeometry(1.85, 5.2, 8);
  pineCrownGeo.translate(0, 4.2, 0);
  // White base colour: per-instance colours below carry the hue. A dark base
  // colour multiplied by a dark instance colour rendered the trees black.
  const pineCrownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, // per-instance colours below carry the hue
    roughness: 0.82,
    metalness: 0.0,
    vertexColors: true,
  });

  const pineTopGeo = new THREE.ConeGeometry(1.25, 3.6, 8);
  pineTopGeo.translate(0, 6.4, 0);

  const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    map: stonePBR.albedo,
    normalMap: stonePBR.normal,
    roughness: 0.82,
    metalness: 0.05,
  });

  const grassGeo = new THREE.ConeGeometry(0.18, 0.85, 4);
  grassGeo.translate(0, 0.42, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, // per-instance colour carries the blade hue
    roughness: 0.75,
    metalness: 0.0,
    vertexColors: true,
  });

  let activeInstanceCount = 0;

  const rebuildFoliage = (densityMultiplier: number): number => {
    foliageGroup.clear();

    const treeCount = Math.floor(650 * densityMultiplier);
    const rockCount = Math.floor(420 * densityMultiplier);
    const grassCount = Math.floor(4200 * densityMultiplier);

    // ------------------------------------------------------------------
    // Helper: build placement arrays in JS, then let Go convert them to
    // InstancedMesh-ready matrices in one batch. Falls back to per-instance
    // JS if the kernel is offline.
    // ------------------------------------------------------------------
    const buildInstances = (
      maxCount: number,
      xRange: number,
      zRange: number,
      exclusions: { cx: number; cz: number; r: number }[],
      yMin: number,
      yMax: number,
      scaleMin: number,
      scaleMax: number,
      colorHue: number,
      colorHueVar: number,
      colorSat: number,
      colorLightMin: number,
      colorLightMax: number,
      yawVar: number,
      yOffset: number,
      scaleYMin: number,
      scaleYMax: number,
    ): { positions: Float32Array; scales: Float32Array; rotations: Float32Array; colors: Float32Array; placed: number } => {
      const positions = new Float32Array(maxCount * 3);
      const scales = new Float32Array(maxCount * 3);
      const rotations = new Float32Array(maxCount);
      const colors = new Float32Array(maxCount * 3);

      let seed = 42;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      // HSL to RGB helper
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };

      let placed = 0;
      for (let i = 0; i < maxCount * 2 && placed < maxCount; i++) {
        const tx = (rand() - 0.5) * xRange;
        const tz = (rand() - 0.5) * zRange;

        let excluded = false;
        for (const e of exclusions) {
          if (Math.hypot(tx - e.cx, tz - e.cz) < e.r) {
            excluded = true;
            break;
          }
        }
        if (excluded) continue;

        const ty = sampleTerrainHeight(tx, tz);
        if (ty < yMin || ty > yMax) continue;

        const scale = scaleMin + rand() * (scaleMax - scaleMin);
        const sx = scale;
        const sy = scale * (scaleYMin + rand() * (scaleYMax - scaleYMin));
        const sz = scale;

        positions[placed * 3] = tx;
        positions[placed * 3 + 1] = ty + yOffset;
        positions[placed * 3 + 2] = tz;
        scales[placed * 3] = sx;
        scales[placed * 3 + 1] = sy;
        scales[placed * 3 + 2] = sz;
        rotations[placed] = rand() * Math.PI * yawVar;

        const h = colorHue + (rand() - 0.5) * colorHueVar;
        const s = colorSat;
        const l = colorLightMin + rand() * (colorLightMax - colorLightMin);
        let r: number, g: number, b: number;
        if (s === 0) {
          r = g = b = l;
        } else {
          const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
          const p = 2 * l - q;
          r = hue2rgb(p, q, h + 1 / 3);
          g = hue2rgb(p, q, h);
          b = hue2rgb(p, q, h - 1 / 3);
        }
        colors[placed * 3] = r;
        colors[placed * 3 + 1] = g;
        colors[placed * 3 + 2] = b;

        placed++;
      }

      return { positions, scales, rotations, colors, placed };
    };

    const useGo = goWasmBridge.isActive;

    // ------------------------------------------------------------------
    // Trees (3 meshes per tree share one matrix + color)
    // ------------------------------------------------------------------
    const treePlacement = buildInstances(
      treeCount,
      310, 310,
      [{ cx: -22, cz: -18, r: 17 }, { cx: 48, cz: -36, r: 15 }, { cx: -48, cz: 42, r: 12 }],
      WATER_LEVEL + 0.9,
      23.0,
      0.72, 1.47,
      0.31, 0.07, 0.5, 0.3, 0.46,
      2, // yawVar (full 2PI)
      0, // yOffset
      0.9, 1.15
    );

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePlacement.placed);
    const crownInst = new THREE.InstancedMesh(pineCrownGeo, pineCrownMat, treePlacement.placed);
    const topInst = new THREE.InstancedMesh(pineTopGeo, pineCrownMat, treePlacement.placed);
    trunkInst.castShadow = true;
    crownInst.castShadow = true;
    crownInst.receiveShadow = true;
    topInst.castShadow = true;

    if (useGo) {
      const result = goWasmBridge.generateInstanceMatrices(
        treePlacement.positions,
        treePlacement.scales,
        treePlacement.rotations,
        treePlacement.colors
      );
      if (result) {
        const m = result.matrices;
        trunkInst.instanceMatrix.array.set(m, 0);
        trunkInst.instanceMatrix.needsUpdate = true;
        crownInst.instanceMatrix.array.set(m, 0);
        crownInst.instanceMatrix.needsUpdate = true;
        topInst.instanceMatrix.array.set(m, 0);
        topInst.instanceMatrix.needsUpdate = true;

        const c = result.colors;
        crownInst.instanceColor = new THREE.InstancedBufferAttribute(
          new Float32Array(c), 3
        );
        crownInst.instanceColor.needsUpdate = true;
        topInst.instanceColor = new THREE.InstancedBufferAttribute(
          new Float32Array(c), 3
        );
        topInst.instanceColor.needsUpdate = true;
      }
    } else {
      for (let i = 0; i < treePlacement.placed; i++) {
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(
            treePlacement.positions[i * 3],
            treePlacement.positions[i * 3 + 1],
            treePlacement.positions[i * 3 + 2]
          ),
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(0, treePlacement.rotations[i], 0)
          ),
          new THREE.Vector3(
            treePlacement.scales[i * 3],
            treePlacement.scales[i * 3 + 1],
            treePlacement.scales[i * 3 + 2]
          )
        );
        trunkInst.setMatrixAt(i, m);
        crownInst.setMatrixAt(i, m);
        topInst.setMatrixAt(i, m);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      topInst.instanceMatrix.needsUpdate = true;
      const colorVariation = new THREE.Color();
      for (let i = 0; i < treePlacement.placed; i++) {
        colorVariation.setHSL(
          treePlacement.colors[i * 3],
          treePlacement.colors[i * 3 + 1],
          treePlacement.colors[i * 3 + 2]
        );
        crownInst.setColorAt(i, colorVariation);
        topInst.setColorAt(i, colorVariation);
      }
      crownInst.instanceColor!.needsUpdate = true;
      topInst.instanceColor!.needsUpdate = true;
    }

    trunkInst.count = treePlacement.placed;
    crownInst.count = treePlacement.placed;
    topInst.count = treePlacement.placed;
    foliageGroup.add(trunkInst, crownInst, topInst);

    // ------------------------------------------------------------------
    // Instanced Boulders
    // ------------------------------------------------------------------
    const rockPlacement = buildInstances(
      rockCount,
      320, 320,
      [{ cx: -22, cz: -18, r: 15 }],
      WATER_LEVEL - 0.5,
      Infinity,
      0.5, 2.3,
      0, 0, 1, 0, 0,
      3, // yawVar (full rotation)
      0.2, // yOffset
      1, 1
    );

    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockPlacement.placed);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;

    if (useGo) {
      const result = goWasmBridge.generateInstanceMatrices(
        rockPlacement.positions,
        rockPlacement.scales,
        rockPlacement.rotations,
        undefined
      );
      if (result) {
        const m = result.matrices;
        rockInst.instanceMatrix.array.set(m, 0);
        rockInst.instanceMatrix.needsUpdate = true;
      } else {
        for (let i = 0; i < rockPlacement.placed; i++) {
          const m = new THREE.Matrix4().compose(
            new THREE.Vector3(
              rockPlacement.positions[i * 3],
              rockPlacement.positions[i * 3 + 1],
              rockPlacement.positions[i * 3 + 2]
            ),
            new THREE.Quaternion().setFromEuler(
              new THREE.Euler(0, rockPlacement.rotations[i], 0)
            ),
            new THREE.Vector3(
              rockPlacement.scales[i * 3],
              rockPlacement.scales[i * 3 + 1],
              rockPlacement.scales[i * 3 + 2]
            )
          );
          rockInst.setMatrixAt(i, m);
        }
      }
    } else {
      for (let i = 0; i < rockPlacement.placed; i++) {
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(
            rockPlacement.positions[i * 3],
            rockPlacement.positions[i * 3 + 1],
            rockPlacement.positions[i * 3 + 2]
          ),
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(0, rockPlacement.rotations[i], 0)
          ),
          new THREE.Vector3(
            rockPlacement.scales[i * 3],
            rockPlacement.scales[i * 3 + 1],
            rockPlacement.scales[i * 3 + 2]
          )
        );
        rockInst.setMatrixAt(i, m);
      }
      rockInst.instanceMatrix.needsUpdate = true;
    }
    rockInst.count = rockPlacement.placed;
    foliageGroup.add(rockInst);

    // ------------------------------------------------------------------
    // Instanced Meadow Grass Blades
    // ------------------------------------------------------------------
    const grassPlacement = buildInstances(
      grassCount,
      260, 260,
      [{ cx: -22, cz: -18, r: 14.5 }, { cx: 48, cz: -36, r: 13 }],
      WATER_LEVEL + 0.6,
      16.5,
      0.7, 1.6,
      0.28, 0.09, 0.55, 0.36, 0.52,
      1, // yawVar (full 2PI)
      0,
      1, 1
    );

    const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassPlacement.placed);
    grassInst.receiveShadow = true;

    if (useGo) {
      const result = goWasmBridge.generateInstanceMatrices(
        grassPlacement.positions,
        grassPlacement.scales,
        grassPlacement.rotations,
        grassPlacement.colors
      );
      if (result) {
        const m = result.matrices;
        grassInst.instanceMatrix.array.set(m, 0);
        grassInst.instanceMatrix.needsUpdate = true;

        const c = result.colors;
        grassInst.instanceColor = new THREE.InstancedBufferAttribute(
          new Float32Array(c), 3
        );
        grassInst.instanceColor.needsUpdate = true;
      }
    } else {
      for (let i = 0; i < grassPlacement.placed; i++) {
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(
            grassPlacement.positions[i * 3],
            grassPlacement.positions[i * 3 + 1],
            grassPlacement.positions[i * 3 + 2]
          ),
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(0, grassPlacement.rotations[i], 0)
          ),
          new THREE.Vector3(
            grassPlacement.scales[i * 3],
            grassPlacement.scales[i * 3 + 1],
            grassPlacement.scales[i * 3 + 2]
          )
        );
        grassInst.setMatrixAt(i, m);
      }
      grassInst.instanceMatrix.needsUpdate = true;
      const colorVariation = new THREE.Color();
      for (let i = 0; i < grassPlacement.placed; i++) {
        colorVariation.setHSL(
          grassPlacement.colors[i * 3],
          grassPlacement.colors[i * 3 + 1],
          grassPlacement.colors[i * 3 + 2]
        );
        grassInst.setColorAt(i, colorVariation);
      }
      grassInst.instanceColor!.needsUpdate = true;
    }
    grassInst.count = grassPlacement.placed;
    foliageGroup.add(grassInst);

    activeInstanceCount =
      treePlacement.placed * 3 + rockPlacement.placed + grassPlacement.placed;
    return activeInstanceCount;
  };

  activeInstanceCount = rebuildFoliage(1.0);

  // ============================================================================
  // 8. LIVE CUSTOM ONLINE GLTF SPAWNER AT SANCTUARY PEDESTAL
  // ============================================================================
  const spawnOnlineAssetAtSanctuary = (url: string, _label: string): Promise<boolean> => {
    return new Promise((resolve) => {
      gltfLoader.load(
        url,
        (gltf) => {
          heroPedestalObject.clear();
          const model = gltf.scene;
          // Normalize bounding box to fit pedestal nicely
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          box.getSize(size);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const scale = 2.4 / maxDim;
          model.scale.setScalar(scale);

          const center = new THREE.Vector3();
          box.getCenter(center);
          model.position.sub(center.multiplyScalar(scale));

          model.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          heroPedestalObject.add(model);
          resolve(true);
        },
        undefined,
        () => {
          resolve(false);
        }
      );
    });
  };

  return {
    heroPedestalObject,
    astrolabeGroup,
    crystalCore,
    orbitingLightsGroup,
    godRaysGroup,
    beaconPillars,
    birdMixers,
    birdNodes,
    fireflies,
    foliageGroup,
    activeInstanceCount,
    rebuildFoliage,
    spawnOnlineAssetAtSanctuary,
    updateGodRays,
  };
}
