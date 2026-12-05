import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { GpuFrameTimer } from './engine/gpuTimer';
import { sampleTimeOfDay, formatClock } from './engine/timeOfDay';
import { detectHardware, sampleUtilization, HardwareProfile, LiveUtilization } from './engine/systemProbe';
import { AdaptiveQualityController, AdaptiveState } from './engine/adaptiveQuality';
import { SystemPanel } from './components/SystemPanel';
import { HudOverlay } from './components/layout/HudOverlay';
import { TopToolbar } from './components/layout/TopToolbar';
import { BiomeBar } from './components/layout/BiomeBar';
import { ControlsPill } from './components/layout/ControlsPill';

import {
  createAncientStonePBR,
  createProceduralEnvMap,
  createTerrainDetailPBR,
} from './engine/pbrGenerator';
import {
  createAtmosphericSkyDome,
  createCustomWaterShaderMesh,
  createOpenWorldTerrainMesh,
  sampleTerrainHeight,
  WATER_LEVEL,
  WORLD_LANDMARKS,
  WorldLandmark,
} from './engine/worldTerrain';
import {
  AnimatedWorldHandles,
  createExplorerAvatar,
  INITIAL_ONLINE_ASSETS,
  OnlineAssetEntry,
  populateOpenWorld,
} from './engine/worldObjects';
import { ColorGradePass } from './engine/colorGradePass';
import {
  BenchmarkController,
  BenchmarkResultReport,
  BENCHMARK_STAGES,
  BenchmarkStageInfo,
  CameraMode,
  DebugRenderMode,
  DEFAULT_GRAPHICS_SETTINGS,
  GraphicsSettings,
  QUALITY_PRESETS,
  QualityPresetName,
} from './engine/benchmarkAndPasses';
import { goWasmBridge } from './engine/wasmKernel';
import { LiveTelemetryData, TelemetryHUD } from './components/TelemetryHUD';
import { DrawerTab, InspectorDrawer } from './components/InspectorDrawer';
import {
  BenchmarkProgressBanner,
  BenchmarkResultModal,
  OpenWorldMinimap,
} from './components/MinimapAndBenchmarkModal';

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Graphics & Engine Settings State
  const [settings, setSettings] = useState<GraphicsSettings>(DEFAULT_GRAPHICS_SETTINGS);
  const settingsRef = useRef<GraphicsSettings>(DEFAULT_GRAPHICS_SETTINGS);

  // Active Right-Hand Inspector Drawer ('graphics' open by default on desktop
  // for immediate fidelity testing; stays closed on phones where it would
  // cover the viewport as a bottom sheet).
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
      ? null
      : 'graphics'
  );

  // Camera Mode ('third-person' | 'first-person' | 'free-fly')
  const [cameraMode, setCameraMode] = useState<CameraMode>('third-person');
  const cameraModeRef = useRef<CameraMode>('third-person');

  // Online CC0 Assets Status
  const [onlineAssets, setOnlineAssets] = useState<OnlineAssetEntry[]>(INITIAL_ONLINE_ASSETS);

  // Active Landmark proximity / toast notification
  const [activeLandmarkId, setActiveLandmarkId] = useState<string | null>('pbr-sanctuary');
  const [toastBanner, setToastBanner] = useState<string | null>(
    'AETHERIA GO-GL // Explore with WASD + Mouse Drag or click any Landmark to Fast-Travel'
  );

  // Automated Benchmark State
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [benchmarkProgress, setBenchmarkProgress] = useState(0);
  const [benchmarkStage, setBenchmarkStage] = useState<BenchmarkStageInfo>(BENCHMARK_STAGES[0]);
  const [benchmarkReport, setBenchmarkReport] = useState<BenchmarkResultReport | null>(null);

  // Live Telemetry State
  const [telemetry, setTelemetry] = useState<LiveTelemetryData>({
    fps: 60,
    frameTimeMs: 16.6,
    gpuFrameMs: null,
    onePercentLowFps: 58,
    drawCalls: 42,
    triangles: 145000,
    instances: 6200,
    sparklineMs: Array(60).fill(16.6),
    playerPos: [-22, 3.0, -7],
    headingDeg: 0,
    currentBiome: 'PBR CALIBRATION SANCTUARY',
    wasmStats: goWasmBridge.getRuntimeStats(6200),
  });

  //Mutable Engine Refs for immediate updates without recreating scene
  const engineRefs = useRef<{
    renderer?: THREE.WebGLRenderer;
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    composer?: EffectComposer;
    bloomPass?: UnrealBloomPass;
    sunLight?: THREE.DirectionalLight | null;
    csm?: CSM | null;
    gpuTimer?: GpuFrameTimer;
    registerCSM?: (root: THREE.Object3D) => void;
    ambientLight?: THREE.HemisphereLight;
    /** Weak fill light from above — sky bounce that actually illuminates shadowed surfaces. */
    fillLight?: THREE.DirectionalLight;
    skyUniforms?: Record<string, THREE.IUniform>;
    waterUniforms?: Record<string, THREE.IUniform>;
    waterMesh?: THREE.Mesh;
    /** GPU time-of-day color grade pass (post-process). */
    colorGradePass?: ColorGradePass;
    worldHandles?: AnimatedWorldHandles;
    benchmarkCtrl: BenchmarkController;
    playerPos: THREE.Vector3;
    playerVelY: number;
    isGrounded: boolean;
    yaw: number;
    pitch: number;
    normalOverrideMat: THREE.MeshNormalMaterial;
    depthOverrideMat: THREE.MeshDepthMaterial;
    lastEnvMapHour: number;
    lastPmremRebuildAt?: number;
    instanceCount?: number;
  }>({
    benchmarkCtrl: new BenchmarkController(),
    playerPos: new THREE.Vector3(-22, sampleTerrainHeight(-22, -7), -7),
    playerVelY: 0,
    isGrounded: true,
    yaw: Math.PI, // Facing north toward the PBR Calibration Sanctuary & Khronos Helmet
    pitch: 0.16,
    normalOverrideMat: new THREE.MeshNormalMaterial(),
    depthOverrideMat: new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking }),
    lastEnvMapHour: -99,
    lastPmremRebuildAt: 0,
  });

  // Hardware probe + adaptive quality (RAGE-style frame budget)
  const [hardwareProfile, setHardwareProfile] = useState<HardwareProfile | null>(null);
  const [utilization, setUtilization] = useState<LiveUtilization | null>(null);
  const [showSystem, setShowSystem] = useState(false);
  const adaptiveRef = useRef(new AdaptiveQualityController(16.7));
  const [adaptiveState, setAdaptiveState] = useState<AdaptiveState>(
    adaptiveRef.current.state
  );

  const showToast = useCallback((msg: string) => {
    setToastBanner(msg);
  }, []);

  // Docks are mutually exclusive so panels never stack into overflow on
  // small screens (and the right column stays tidy on desktop).
  const toggleDrawerTab = useCallback((tab: Exclude<DrawerTab, null>) => {
    setActiveDrawer((prev) => (prev === tab ? null : tab));
    setShowSystem(false);
  }, []);
  const toggleSystemPanel = useCallback(() => {
    setShowSystem((v) => !v);
    setActiveDrawer(null);
  }, []);

  // ------------------------------------------------------------------
  // updateSkyAndSunForTimeOfDay — cheap per-frame light/sky uniform
  // updates. Called every frame while timeOfDay changes (slider drag,
  // orbit cycle). Zero resource rebuilds — just Vector3/Color copies.
  // ------------------------------------------------------------------
  const updateSkyAndSunForTimeOfDay = useCallback((tod: number, elapsedSec: number) => {
    const {
      ambientLight, skyUniforms, waterUniforms, csm, sunLight, scene,
    } = engineRefs.current;
    if (!ambientLight || !scene) return;

    const settings = settingsRef.current;
    const solarAngle = ((tod - 6.0) / 24.0) * Math.PI * 2.0;
    const sunElev = Math.sin(solarAngle);
    const sunAzim = Math.cos(solarAngle);
    const sunVec = new THREE.Vector3(
      sunAzim * 130,
      Math.max(-35, sunElev * 125),
      Math.sin(solarAngle * 0.7) * 85,
    );

    const timeSample = sampleTimeOfDay(tod);
    const currentSunColor = timeSample.sun.clone();

    const sunLights = csm ? csm.lights : sunLight ? [sunLight] : [];
    if (csm) {
      const dirTowardSun = sunVec.clone();
      if (dirTowardSun.y < 22) dirTowardSun.y = 22;
      csm.lightDirection.copy(dirTowardSun.normalize());
    } else if (sunLight) {
      sunLight.position.copy(sunVec);
    }
    for (const l of sunLights) {
      l.color.copy(currentSunColor);
      l.intensity = timeSample.sunIntensity;
    }
    ambientLight.color.copy(timeSample.ambient);
    // Boost skylight bounce so shadowed surfaces actually receive illumination
    ambientLight.intensity = timeSample.ambientIntensity * 1.6;

    if (skyUniforms) {
      skyUniforms.uSunDirection.value.copy(sunVec).normalize();
      skyUniforms.uSunColor.value.copy(currentSunColor);
      skyUniforms.uNightFactor.value = 1.0 - timeSample.dayNightBalance;
      skyUniforms.uZenithColor.value.copy(timeSample.zenith);
      skyUniforms.uHorizonColor.value.copy(timeSample.horizon);
      scene.fog = new THREE.FogExp2(
        timeSample.fog,
        settings.debugMode === 'depth-fog' ? 0.014 : settings.fogDensity,
      );
    }

    if (waterUniforms && skyUniforms) {
      waterUniforms.uSunDirection.value.copy(sunVec).normalize();
      waterUniforms.uSunColor.value.copy(currentSunColor);
      waterUniforms.uSkyHorizonColor.value.copy(skyUniforms.uHorizonColor.value);
    }

    // Fill light: weak sky bounce from above, strongest at dawn/dusk when
    // shadows are longest, weakest at noon, off at night.
    const fillLight = engineRefs.current.fillLight;
    if (fillLight) {
      fillLight.color.copy(timeSample.zenith);
      // Intensity bell curve: max ~0.15 at low sun, 0 at noon and night
      const fillIntensity = Math.max(0, 1.0 - Math.abs(sunElev) / 18.0) * 0.15;
      fillLight.intensity = fillIntensity;
    }

    // GPU color grade: normalized time-of-day (0 = midnight, 0.5 = noon).
    const colorGradePass = engineRefs.current.colorGradePass;
    if (colorGradePass && settingsRef.current.colorGradeEnabled) {
      colorGradePass.setTimeOfDay(tod / 24.0);
    }

    // CPU-optimal light scattering: sun-aligned crepuscular shafts whose
    // intensity tracks the sun elevation (strong at dawn/dusk, off at noon/night).
    const worldHandles = engineRefs.current.worldHandles;
    if (worldHandles) {
      worldHandles.updateGodRays(sunVec, sunElev, elapsedSec);
    }
  }, []);

  // Synchronize Graphics Settings to Three.js Renderer, Shadows, Bloom, Fog & Shaders
  const syncGraphicsSettingsToEngine = useCallback((next: GraphicsSettings) => {
    const prev = settingsRef.current;
    settingsRef.current = next;

    const {
      renderer,
      scene,
      composer,
      bloomPass,
      sunLight,
      csm,
      waterMesh,
      worldHandles,
    } = engineRefs.current;

    if (!renderer || !scene) return;

    // 1. Render Scale / Super-Sampling
    if (prev.renderScale !== next.renderScale) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * next.renderScale;
      renderer.setPixelRatio(dpr);
      composer?.setPixelRatio(dpr);
    }

    // 2. Tone Mapping & Exposure
    const toneMapLookup = {
      ACESFilmic: THREE.ACESFilmicToneMapping,
      AgX: THREE.AgXToneMapping,
      Reinhard: THREE.ReinhardToneMapping,
      Cineon: THREE.CineonToneMapping,
      Linear: THREE.LinearToneMapping,
    };
    renderer.toneMapping = toneMapLookup[next.toneMapping] ?? THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = next.exposure;

    // 3. Bloom Pass
    if (bloomPass) {
      bloomPass.enabled = next.bloomEnabled && next.debugMode === 'final-pbr';
      bloomPass.strength = next.bloomStrength;
      bloomPass.threshold = next.bloomThreshold;
      bloomPass.radius = next.bloomRadius;
    }

    // GPU color grade pass toggle — cheap full-screen shader, disabled on LOW.
    const colorGradePass = engineRefs.current.colorGradePass;
    if (colorGradePass && prev.colorGradeEnabled !== next.colorGradeEnabled) {
      colorGradePass.enabled = next.colorGradeEnabled;
    }

    // 4. Shadow Cascades — one light per cascade when CSM is active
    const shadowLights: THREE.DirectionalLight[] = csm
      ? csm.lights
      : sunLight
      ? [sunLight]
      : [];
    renderer.shadowMap.enabled = next.shadowsEnabled;
    for (const l of shadowLights) {
      l.castShadow = next.shadowsEnabled;
      if (prev.shadowMapSize !== next.shadowMapSize) {
        l.shadow.mapSize.set(next.shadowMapSize, next.shadowMapSize);
        l.shadow.map?.dispose();
        l.shadow.map = null;
      }
    }
    if (csm && prev.shadowMapSize !== next.shadowMapSize) {
      csm.shadowMapSize = next.shadowMapSize;
      csm.updateFrustums();
    }

    // 5. Foliage Density Rebuild
    if (prev.foliageDensity !== next.foliageDensity && worldHandles) {
      engineRefs.current.instanceCount = worldHandles.rebuildFoliage(
        next.foliageDensity
      );
    }

    // 6. God-Rays & Water Visibility
    if (worldHandles) {
      worldHandles.godRaysGroup.visible = next.godRaysEnabled;
    }
    if (waterMesh) {
      waterMesh.visible = true;
    }

    // 7. Solar Ephemeris & Time of Day Lighting — cheap uniforms handled by
    // updateSkyAndSunForTimeOfDay every frame. Here we only do the expensive
    // PMREM env-map rebuild, throttled to 1 Hz so slider drags don't freeze.
    const nowMs = performance.now();
    if (
      Math.abs(engineRefs.current.lastEnvMapHour - next.timeOfDay) > 0.8 &&
      nowMs - (engineRefs.current.lastPmremRebuildAt ?? 0) >= 1000
    ) {
      engineRefs.current.lastEnvMapHour = next.timeOfDay;
      engineRefs.current.lastPmremRebuildAt = nowMs;
      const envTex = createProceduralEnvMap(renderer, next.timeOfDay);
      scene.environment = next.waterReflections ? envTex : null;
    } else if (!next.waterReflections) {
      scene.environment = null;
    }

    // 8. G-Buffer / Render Pass Diagnostic Mode
    if (prev.debugMode !== next.debugMode) {
      if (next.debugMode === 'normals') {
        scene.overrideMaterial = engineRefs.current.normalOverrideMat;
      } else if (next.debugMode === 'depth-fog') {
        scene.overrideMaterial = null;
      } else {
        scene.overrideMaterial = null;
      }

      // Toggle wireframe & roughness-unlit across standard meshes
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.name === 'AtmosphericSkyDome') return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if ('wireframe' in m) {
              (m as THREE.MeshStandardMaterial).wireframe = next.debugMode === 'wireframe';
            }
            if (next.debugMode === 'roughness-unlit' && 'envMapIntensity' in m) {
              (m as THREE.MeshStandardMaterial).envMapIntensity = 0.0;
            } else if ('envMapIntensity' in m) {
              (m as THREE.MeshStandardMaterial).envMapIntensity = 1.0;
            }
          });
        }
      });
    }
  }, []);

  // Debounce time-of-day-only slider changes so rapid dragging doesn't
  // trigger 60 expensive syncs/second. Sky uniforms update every frame via
  // updateSkyAndSunForTimeOfDay; the full resource sync waits until the user
  // stops dragging (~200ms).
  const timeOfDayDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleUpdateSettings = useCallback(
    (partial: Partial<GraphicsSettings>) => {
      setSettings((prev) => {
        const updated = { ...prev, ...partial };

        // If only timeOfDay changed (and auto cycle is off), defer the
        // expensive sync; the cheap uniform update happens every frame.
        const timeOnlyChanged =
          partial.timeOfDay !== undefined &&
          Object.keys(partial).length === 1 &&
          !settingsRef.current.autoTimeCycle;

        if (timeOnlyChanged) {
          if (timeOfDayDebounceRef.current) {
            clearTimeout(timeOfDayDebounceRef.current);
          }
          updateSkyAndSunForTimeOfDay(updated.timeOfDay, performance.now() * 0.001);
          timeOfDayDebounceRef.current = setTimeout(() => {
            syncGraphicsSettingsToEngine(settingsRef.current);
            timeOfDayDebounceRef.current = null;
          }, 200);
        } else {
          updateSkyAndSunForTimeOfDay(updated.timeOfDay, performance.now() * 0.001);
          syncGraphicsSettingsToEngine(updated);
        }

        return updated;
      });
    },
    [syncGraphicsSettingsToEngine]
  );

  const handleApplyPreset = useCallback(
    (presetName: QualityPresetName) => {
      const presetValues = QUALITY_PRESETS[presetName];
      const next = { ...settingsRef.current, ...presetValues, preset: presetName };
      updateSkyAndSunForTimeOfDay(next.timeOfDay, performance.now() * 0.001);
      handleUpdateSettings({ ...presetValues, preset: presetName });
      showToast(`Applied [${presetName}] Graphics Fidelity Preset`);
    },
    [handleUpdateSettings, showToast, updateSkyAndSunForTimeOfDay]
  );

  // Fast-Travel to any World Landmark or Asset Coords
  const handleTeleportToCoords = useCallback(
    (x: number, _y: number, z: number, label: string) => {
      const groundY = Math.max(WATER_LEVEL, sampleTerrainHeight(x, z));
      engineRefs.current.playerPos.set(x, groundY, z + 9.5);
      engineRefs.current.playerVelY = 0;
      engineRefs.current.yaw = Math.PI; // Face toward landmark center
      engineRefs.current.pitch = 0.14;
      showToast(`Fast-Traveled to ${label} (${Math.round(x)}, ${Math.round(z)})`);
    },
    [showToast]
  );

  const handleFastTravelLandmark = useCallback(
    (lm: WorldLandmark) => {
      setActiveLandmarkId(lm.id);
      const tx = lm.x + lm.cameraOffset[0] * 0.65;
      const tz = lm.z + lm.cameraOffset[2] * 0.65;
      const ty = Math.max(WATER_LEVEL, sampleTerrainHeight(tx, tz));
      engineRefs.current.playerPos.set(tx, ty, tz);
      engineRefs.current.playerVelY = 0;
      engineRefs.current.yaw = Math.atan2(tx - lm.x, tz - lm.z);
      engineRefs.current.pitch = 0.14;
      showToast(`Arrived at ${lm.name} — ${lm.subtitle}`);
    },
    [showToast]
  );

  // Start / Stop Automated 4-Stage Graphics Benchmark
  const handleStartBenchmark = useCallback(() => {
    setBenchmarkReport(null);
    setIsBenchmarking(true);
    setActiveDrawer(null); // Maximize unobstructed 3D viewport during benchmark!
    engineRefs.current.benchmarkCtrl.start();
    showToast('Running 4-Stage Automated Visual Fidelity Benchmark...');
  }, [showToast]);

  const handleStopBenchmark = useCallback(() => {
    engineRefs.current.benchmarkCtrl.stop();
    setIsBenchmarking(false);
    showToast('Benchmark aborted — returned to manual exploration.');
  }, [showToast]);

  // Initialize Three.js WebGL2 Open World & Go WASM Kernel
  useEffect(() => {
    goWasmBridge.init();

    const container = mountRef.current;
    if (!container) return;

    // 1. WebGL2 High-Performance Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2) * settingsRef.current.renderScale
    );
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft was removed in r1xx
    // Accumulate draw stats across every composer pass instead of the last one.
    renderer.info.autoReset = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = settingsRef.current.exposure;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. Scene & Perspective Camera
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xd89b72, settingsRef.current.fogDensity);

    const camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.15,
      550
    );

    // 3. Post-Processing Pipeline (EffectComposer + RenderPass + UnrealBloomPass + OutputPass)
    // EffectComposer's default target is not multisampled, so edges were
    // aliased regardless of the renderer's antialias flag. 4x MSAA fixes that.
    const msaaTarget = new THREE.WebGLRenderTarget(
      window.innerWidth,
      window.innerHeight,
      { type: THREE.HalfFloatType, samples: 4 }
    );
    const composer = new EffectComposer(renderer, msaaTarget);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    // GPU time-of-day color grade: yellow evening, blue night, neutral day.
    // Runs on the GPU as a single full-screen pass — zero CPU per-pixel cost.
    const colorGradePass = new ColorGradePass();
    colorGradePass.enabled = settingsRef.current.colorGradeEnabled;
    composer.addPass(colorGradePass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      settingsRef.current.bloomStrength,
      settingsRef.current.bloomRadius,
      settingsRef.current.bloomThreshold
    );
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // 4. Directional Sun Light with High-Res Shadow Cascade + Hemisphere Sky Light
    // Sky tint from above, warmer ground bounce from below (a blue ground
    // colour made every shadow read as cold navy).
    const ambientLight = new THREE.HemisphereLight(0xdbeafe, 0x4a4436, 0.6);
    scene.add(ambientLight);

    // Weak fill light from above — sky bounce that actually illuminates
    // shadowed surfaces. Much weaker than the sun, coloured by the sky.
    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.15);
    fillLight.position.set(0, 50, 0);
    fillLight.castShadow = false;
    scene.add(fillLight);

    // 4. Cascade Shadow Maps: one directional light per cascade so near-field
    // shadows stay crisp while the far cascade still covers the open world.
    // If CSM cannot be constructed we fall back to a single shadow light.
    let csm: CSM | null = null;
    let sunLight: THREE.DirectionalLight | null = null;
    try {
      csm = new CSM({
        maxFar: 230,
        cascades: 3,
        mode: 'practical',
        parent: scene,
        shadowMapSize: settingsRef.current.shadowMapSize,
        lightDirection: new THREE.Vector3(0.6, 0.7, 0.35).normalize(),
        camera,
        lightIntensity: 2.8,
        lightNear: 1,
        lightFar: 500,
        lightMargin: 140,
      });
      csm.lights.forEach((l) => {
        l.color.setHex(0xfff1d6);
        l.shadow.bias = -0.0004;
      });
    } catch {
      csm = null;
    }

    if (!csm) {
      sunLight = new THREE.DirectionalLight(0xfff1d6, 2.8);
      sunLight.position.set(-90, 68, -55);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(
        settingsRef.current.shadowMapSize,
        settingsRef.current.shadowMapSize
      );
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 280;
      const shadowBounds = 95;
      sunLight.shadow.camera.left = -shadowBounds;
      sunLight.shadow.camera.right = shadowBounds;
      sunLight.shadow.camera.top = shadowBounds;
      sunLight.shadow.camera.bottom = -shadowBounds;
      sunLight.shadow.bias = -0.0005;
      scene.add(sunLight);
    }

    // GPU TIME_ELAPSED_EXT measurements (null-safe when unsupported).
    const gpuTimer = new GpuFrameTimer(
      renderer.getContext() as WebGL2RenderingContext
    );

    // Probe the GPU/device on boot and start from the tier it can handle.
    const profile = detectHardware(renderer);
    setHardwareProfile(profile);
    adaptiveRef.current.setTargetFrameMs(16.7);
    adaptiveRef.current.setEnabled(true);
    handleUpdateSettings({ ...QUALITY_PRESETS[profile.tier], preset: profile.tier });
    showToast(
      `Detected ${profile.gpuRenderer.slice(0, 40)} — starting on ${profile.tier}`
    );

    // 5. Synthesize 1K Sobel Tangent-Space Normal & Roughness PBR Textures
    const terrainPBR = createTerrainDetailPBR(settingsRef.current.anisotropy);
    const stonePBR = createAncientStonePBR(settingsRef.current.anisotropy);

    // 6. Create Open-World Terrain, Atmospheric Sky Dome & Custom Gerstner Water Shader
    const terrainMesh = createOpenWorldTerrainMesh(terrainPBR);
    scene.add(terrainMesh);

    const { mesh: skyMesh, uniforms: skyUniforms } = createAtmosphericSkyDome();
    scene.add(skyMesh);

    const { mesh: waterMesh, uniforms: waterUniforms } = createCustomWaterShaderMesh();
    scene.add(waterMesh);

    // Register every lit material with the cascade shadow manager. Streamed
    // glTF assets arrive later, so they are registered from the load callback.
    const registerCSM = (root: THREE.Object3D) => {
      if (!csm) return;
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const mm = m as THREE.MeshStandardMaterial;
          if (
            mm.isMeshStandardMaterial ||
            (m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial
          ) {
            csm!.setupMaterial(m);
            m.needsUpdate = true; // recompile with USE_CSM / cascade defines
          }
        }
      });
    };

    // 7. Populate Landmarks, PBR Spheres, Ruins, Light Shafts, Foliage & online glTF assets
    const worldHandles = populateOpenWorld(scene, stonePBR, (assetId, newStatus) => {
      registerCSM(scene);
      setOnlineAssets((prev) =>
        prev.map((a) => (a.id === assetId ? { ...a, status: newStatus } : a))
      );
    });

    // 8. Create Player Explorer Avatar
    const avatar = createExplorerAvatar();
    scene.add(avatar.root);
    registerCSM(scene);

    // Store refs
    engineRefs.current.renderer = renderer;
    engineRefs.current.scene = scene;
    engineRefs.current.camera = camera;
    engineRefs.current.composer = composer;
    engineRefs.current.bloomPass = bloomPass;
    engineRefs.current.colorGradePass = colorGradePass;
    engineRefs.current.sunLight = sunLight;
    engineRefs.current.csm = csm;
    engineRefs.current.gpuTimer = gpuTimer;
    engineRefs.current.registerCSM = registerCSM;
    engineRefs.current.ambientLight = ambientLight;
    engineRefs.current.fillLight = fillLight;
    engineRefs.current.skyUniforms = skyUniforms;
    engineRefs.current.waterUniforms = waterUniforms;
    engineRefs.current.waterMesh = waterMesh;
    engineRefs.current.worldHandles = worldHandles;
    engineRefs.current.instanceCount = worldHandles.activeInstanceCount;

    // QA handle for headless verification: warp the camera and read engine
    // state from a script. Harmless in normal play.
    (window as unknown as { __AETHERIA__?: unknown }).__AETHERIA__ = {
      refs: engineRefs.current,
      warp: (x: number, z: number, yaw = Math.PI, pitch = 0.14) => {
        engineRefs.current.playerPos.set(
          x,
          Math.max(WATER_LEVEL, sampleTerrainHeight(x, z)),
          z
        );
        engineRefs.current.playerVelY = 0;
        engineRefs.current.yaw = yaw;
        engineRefs.current.pitch = pitch;
      },
      setMode: (m: CameraMode) => {
        cameraModeRef.current = m;
        setCameraMode(m);
      },
      setSettings: handleUpdateSettings,
      stats: () => ({
        goReady: (globalThis as { goReady?: boolean }).goReady === true,
        goVersion: (globalThis as { goEngineInfo?: () => { goVersion: string } })
          .goEngineInfo?.().goVersion,
        parity: goWasmBridge.getRuntimeStats(0).terrainParityMaxDiff,
        triangles: engineRefs.current.renderer?.info.render.triangles ?? 0,
        calls: engineRefs.current.renderer?.info.render.calls ?? 0,
      }),
    };

    syncGraphicsSettingsToEngine(settingsRef.current);

    // ========================================================================
    // INPUT LISTENERS (Keyboard + Mouse Drag / Pointer Lock)
    // ========================================================================
    const keys: Record<string, boolean> = {};
    let isDraggingMouse = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      const code = e.code;
      keys[code] = true;

      // Hotkeys for G-Buffer Views [1-5], Camera [C], Benchmark [B], Inspector [V]
      if (code === 'Digit1') handleUpdateSettings({ debugMode: 'final-pbr' });
      else if (code === 'Digit2') handleUpdateSettings({ debugMode: 'wireframe' });
      else if (code === 'Digit3') handleUpdateSettings({ debugMode: 'normals' });
      else if (code === 'Digit4') handleUpdateSettings({ debugMode: 'roughness-unlit' });
      else if (code === 'Digit5') handleUpdateSettings({ debugMode: 'depth-fog' });
      else if (code === 'KeyC') {
        setCameraMode((prev) => {
          const next: CameraMode =
            prev === 'third-person'
              ? 'first-person'
              : prev === 'first-person'
              ? 'free-fly'
              : 'third-person';
          cameraModeRef.current = next;
          showToast(`Camera Mode: ${next.toUpperCase()}`);
          return next;
        });
      } else if (code === 'KeyB') {
        if (!engineRefs.current.benchmarkCtrl.isRunning) {
          handleStartBenchmark();
        }
      } else if (code === 'KeyV') {
        setActiveDrawer((prev) => (prev === 'graphics' ? null : 'graphics'));
      } else if (code === 'KeyG') {
        setActiveDrawer((prev) => (prev === 'go-source' ? null : 'go-source'));
      } else if (code === 'KeyT') {
        handleUpdateSettings({ autoTimeCycle: !settingsRef.current.autoTimeCycle });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.target !== renderer.domElement) return;
      isDraggingMouse = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDraggingMouse) return;
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;

      engineRefs.current.yaw -= dx * 0.0055;
      engineRefs.current.pitch = Math.max(
        -0.75,
        Math.min(1.15, engineRefs.current.pitch + dy * 0.0055)
      );
    };

    const onMouseUp = () => {
      isDraggingMouse = false;
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      composer.setSize(window.innerWidth, window.innerHeight);
      engineRefs.current.csm?.updateFrustums();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('resize', onResize);

    // ========================================================================
    // MAIN 60FPS GAME & TELEMETRY LOOP
    // ========================================================================
    let animFrameId = 0;
    let prevTime = performance.now();
    let telemetryTimer = 0;
    const recentFrameMs: number[] = Array(60).fill(16.6);
    let walkAnimPhase = 0;

    // Throttle WASM boundary crossings to when the player actually moves,
    // so a stationary player does not hit Go's ReadMemStats stop-the-world
    // path every 166 ms.
    let lastBiomeHashPos: { x: number; z: number } | null = null;
    let lastBiomeName: string | null = null;
    const BIOME_MOVE_THRESHOLD_M = 2;

    // Throttle expensive engine sync (PMREM env-map rebuild, shadow cascades)
    // so it doesn't run every frame during auto time-of-day cycle.
    let lastSyncedHour: number | null = null;

    const animate = (now: number) => {
      animFrameId = requestAnimationFrame(animate);

      const rawDt = (now - prevTime) / 1000;
      prevTime = now;
      const dt = Math.min(0.1, Math.max(0.001, rawDt));
      const elapsedSec = now * 0.001;

      const frameMs = rawDt * 1000;
      recentFrameMs.push(frameMs);
      if (recentFrameMs.length > 60) recentFrameMs.shift();

      // Log frame-time spikes alongside the last GC stats so stutters can be
      // attributed to Go's ReadMemStats stop-the-world or JS heap GC.
      if (frameMs > 33) {
        const st = goWasmBridge.getRuntimeStats(0); // 1 Hz-throttled internally
        console.log(
          `[AETHERIA] frame spike ${frameMs.toFixed(1)}ms ` +
          `(gcPauseMs=${st.gcPauseMs.toFixed(2)}, gcCycles=${st.gcCycles}, ` +
          `heapMB=${st.heapAllocMB.toFixed(2)})`
        );
      }

      // Adaptive resolution: hold the 60 fps budget the way console ports do.
      const adaptiveResult = adaptiveRef.current.update(frameMs, now);
      if (adaptiveResult.changed && renderer && composer) {
        const dpr =
          Math.min(window.devicePixelRatio || 1, 2) *
          settingsRef.current.renderScale *
          adaptiveResult.scale;
        renderer.setPixelRatio(dpr);
        composer.setPixelRatio(dpr);
      }

      // 1. Update Dynamic Time-of-Day Cycle if active
      // Cheap uniform updates every frame; expensive PMREM/shadow sync
      // throttled via lastSyncedHour (below).
      if (settingsRef.current.autoTimeCycle) {
        const prevHour = settingsRef.current.timeOfDay;
        const nextHour = (prevHour + dt * 0.45) % 24;
        settingsRef.current.timeOfDay = nextHour;
        updateSkyAndSunForTimeOfDay(nextHour, elapsedSec);
        if (
          lastSyncedHour === null ||
          Math.abs(((nextHour - lastSyncedHour + 24) % 24)) > 0.15
        ) {
          syncGraphicsSettingsToEngine(settingsRef.current);
          lastSyncedHour = nextHour;
        }
      }

      // 2. Animate World Shaders & Landmarks
      skyUniforms.uTime.value = elapsedSec;
      waterUniforms.uTime.value = elapsedSec;

      worldHandles.heroPedestalObject.rotation.y = elapsedSec * 0.45;
      worldHandles.astrolabeGroup.rotation.y = elapsedSec * 0.6;
      worldHandles.astrolabeGroup.rotation.z = Math.sin(elapsedSec * 0.8) * 0.25;
      worldHandles.crystalCore.rotation.y = -elapsedSec * 0.5;
      worldHandles.crystalCore.position.y = 5.5 + Math.sin(elapsedSec * 1.8) * 0.35;
      worldHandles.orbitingLightsGroup.rotation.y = elapsedSec * 0.9;

      // Animate Beacon Rings
      worldHandles.beaconPillars.forEach((ring, idx) => {
        const s = 1.0 + Math.sin(elapsedSec * 2.5 + idx) * 0.08;
        ring.scale.set(s, s, 1);
      });

      // Animate CC0 Bird Flocks
      worldHandles.birdMixers.forEach((mixer) => mixer.update(dt));
      worldHandles.birdNodes.forEach((b) => {
        const angle = elapsedSec * b.speed + b.phase;
        const bx = 18 + Math.cos(angle) * b.radius;
        const bz = 15 + Math.sin(angle) * b.radius;
        const by = b.baseY + Math.sin(elapsedSec * 1.5 + b.phase) * 1.2;
        b.mesh.position.set(bx, by, bz);
        b.mesh.rotation.y = -angle;
      });

      // 3. Player / Camera Movement OR Automated Benchmark Spline
      if (engineRefs.current.benchmarkCtrl.isRunning) {
        avatar.root.visible = true;
        const benchStep = engineRefs.current.benchmarkCtrl.update(
          dt,
          camera,
          renderer.info.render.triangles,
          renderer.info.render.calls
        );
        setBenchmarkProgress(benchStep.progress);
        setBenchmarkStage(benchStep.stage);

        if (benchStep.finished) {
          setIsBenchmarking(false);
          const finalReport = engineRefs.current.benchmarkCtrl.buildReport(settingsRef.current);
          setBenchmarkReport(finalReport);
        }
      } else {
        // Manual Player & Camera Control
        const moveForward =
          (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
          (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
        const moveStrafe =
          (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
          (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
        const isSprinting = keys['ShiftLeft'] || keys['ShiftRight'];

        const yaw = engineRefs.current.yaw;
        const pitch = engineRefs.current.pitch;
        const forwardVec = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const rightVec = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

        const pPos = engineRefs.current.playerPos;
        const mode = cameraModeRef.current;

        if (mode === 'free-fly') {
          avatar.root.visible = false;
          const flySpeed = (isSprinting ? 38.0 : 18.0) * dt;
          const flyDir = new THREE.Vector3(
            -Math.sin(yaw) * Math.cos(pitch),
            -Math.sin(pitch),
            -Math.cos(yaw) * Math.cos(pitch)
          );
          pPos.addScaledVector(flyDir, moveForward * flySpeed);
          pPos.addScaledVector(rightVec, moveStrafe * flySpeed);
          if (keys['Space'] || keys['KeyE']) pPos.y += flySpeed * 0.75;
          if (keys['KeyQ'] || keys['ControlLeft']) pPos.y -= flySpeed * 0.75;

          // Free cam: no gravity, no floor — fly through anything.
          camera.position.copy(pPos);
          const lookTarget = pPos.clone().add(flyDir);
          camera.lookAt(lookTarget);
        } else {
          // 3rd-Person or 1st-Person Ground Physics Controller
          avatar.root.visible = mode === 'third-person';
          const moveSpeed = (isSprinting ? 14.5 : 8.0) * dt;
          const moveVec = new THREE.Vector3()
            .addScaledVector(forwardVec, moveForward)
            .addScaledVector(rightVec, moveStrafe);

          if (moveVec.lengthSq() > 0.001) {
            moveVec.normalize();
            pPos.addScaledVector(moveVec, moveSpeed);
            // Smoothly rotate avatar toward movement vector
            const targetAngle = Math.atan2(moveVec.x, moveVec.z);
            avatar.root.rotation.y = targetAngle;

            walkAnimPhase += dt * (isSprinting ? 14 : 9);
            const swing = Math.sin(walkAnimPhase) * 0.55;
            avatar.leftLeg.rotation.x = swing;
            avatar.rightLeg.rotation.x = -swing;
            avatar.leftArm.rotation.x = -swing * 0.7;
            avatar.rightArm.rotation.x = swing * 0.7;
          } else {
            avatar.leftLeg.rotation.x *= 0.85;
            avatar.rightLeg.rotation.x *= 0.85;
            avatar.leftArm.rotation.x *= 0.85;
            avatar.rightArm.rotation.x *= 0.85;
          }

          // Clamp world bounds
          pPos.x = Math.max(-155, Math.min(155, pPos.x));
          pPos.z = Math.max(-155, Math.min(155, pPos.z));

          // Jump & Gravity
          const groundY = Math.max(WATER_LEVEL - 0.3, sampleTerrainHeight(pPos.x, pPos.z));
          if (keys['Space'] && engineRefs.current.isGrounded) {
            engineRefs.current.playerVelY = 7.8;
            engineRefs.current.isGrounded = false;
          }

          engineRefs.current.playerVelY -= 19.6 * dt;
          pPos.y += engineRefs.current.playerVelY * dt;

          if (pPos.y <= groundY) {
            pPos.y = groundY;
            engineRefs.current.playerVelY = 0;
            engineRefs.current.isGrounded = true;
          }

          avatar.root.position.copy(pPos);

          if (mode === 'third-person') {
            const camDist = 6.2;
            const camX = pPos.x + Math.sin(yaw) * Math.cos(pitch) * camDist;
            const camZ = pPos.z + Math.cos(yaw) * Math.cos(pitch) * camDist;
            const camY = pPos.y + 2.1 + Math.sin(pitch) * camDist;
            const terrainUnderCam = sampleTerrainHeight(camX, camZ) + 0.65;

            camera.position.set(camX, Math.max(camY, terrainUnderCam), camZ);
            camera.lookAt(pPos.x, pPos.y + 1.55, pPos.z);
          } else {
            // First-person eye level
            camera.position.set(pPos.x, pPos.y + 1.75, pPos.z);
            const lookTarget = new THREE.Vector3(
              pPos.x - Math.sin(yaw) * Math.cos(pitch) * 10,
              pPos.y + 1.75 - Math.sin(pitch) * 10,
              pPos.z - Math.cos(yaw) * Math.cos(pitch) * 10
            );
            camera.lookAt(lookTarget);
          }
        }
      }

      // 4. Render: refresh cascade frustums, then run the post chain while
      //    timing actual GPU execution (EXT_disjoint_timer_query_webgl2).
      engineRefs.current.csm?.update();

      const gpuTimer = engineRefs.current.gpuTimer;
      renderer.info.reset(); // autoReset is off: clear the per-frame totals here
      if (settingsRef.current.debugMode === 'normals') {
        gpuTimer?.begin();
        renderer.render(scene, camera);
        gpuTimer?.end();
      } else {
        gpuTimer?.begin();
        composer.render(dt);
        gpuTimer?.end();
      }
      const gpuFrameMs = gpuTimer?.poll() ?? null;
      if (engineRefs.current.benchmarkCtrl.isRunning && gpuFrameMs !== null) {
        engineRefs.current.benchmarkCtrl.gpuTimesMs.push(gpuFrameMs);
      }

      // 5. Update Telemetry HUD at ~6Hz to keep React UI butter-smooth
      telemetryTimer += dt;
      if (telemetryTimer >= 0.16) {
        telemetryTimer = 0;

        // Single-pass min/max/avg — no spread, no sort, no allocation.
        let sum = 0;
        let minF = 1e9;
        let maxF = -1e9;
        for (let i = 0; i < recentFrameMs.length; i++) {
          const v = recentFrameMs[i];
          sum += v;
          if (v < minF) minF = v;
          if (v > maxF) maxF = v;
        }
        const count = Math.max(1, recentFrameMs.length);
        const avgMs = sum / count;
        const worstMs = maxF || avgMs;

        const px = engineRefs.current.playerPos.x;
        const py = engineRefs.current.playerPos.y;
        const pz = engineRefs.current.playerPos.z;

        // Only cross into WASM for spatial hash / biome when the player has
        // moved enough to matter; otherwise reuse the last value.
        let movedEnough =
          !lastBiomeHashPos ||
          Math.abs(px - lastBiomeHashPos.x) > BIOME_MOVE_THRESHOLD_M ||
          Math.abs(pz - lastBiomeHashPos.z) > BIOME_MOVE_THRESHOLD_M;
        if (movedEnough) {
          goWasmBridge.spatialBiomeHash(px, pz);
          lastBiomeHashPos = { x: px, z: pz };
        }

        let nearestId: string | null = null;
        let minDist = 22;
        for (const lm of WORLD_LANDMARKS) {
          const d = Math.hypot(px - lm.x, pz - lm.z);
          if (d < minDist) {
            minDist = d;
            nearestId = lm.id;
          }
        }
        setActiveLandmarkId(nearestId);

        let biome = lastBiomeName ?? '';
        if (movedEnough || lastBiomeName === '') {
          biome = goWasmBridge.biomeName(px, py, pz);
          lastBiomeName = biome;
        }

        setTelemetry({
          fps: Math.min(144, Math.round(1000 / Math.max(1, avgMs))),
          frameTimeMs: avgMs,
          onePercentLowFps: Math.min(144, Math.round(1000 / Math.max(1, worstMs))),
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          instances: worldHandles.activeInstanceCount,
          sparklineMs: recentFrameMs,
          playerPos: [px, py, pz],
          headingDeg: ((-engineRefs.current.yaw * 180) / Math.PI) % 360,
          currentBiome: biome,
          gpuFrameMs,
          wasmStats: goWasmBridge.getRuntimeStats(
            engineRefs.current.instanceCount ?? worldHandles.activeInstanceCount
          ),
        });

        setUtilization(
          sampleUtilization(renderer, {
            fps: Math.min(144, Math.round(1000 / Math.max(1, avgMs))),
            frameTimeMs: avgMs,
            gpuTimeMs: gpuFrameMs,
            instances: engineRefs.current.instanceCount ?? worldHandles.activeInstanceCount,
            renderScale: settingsRef.current.renderScale,
            adaptiveScale: adaptiveRef.current.state.scale,
          })
        );
        setAdaptiveState({ ...adaptiveRef.current.state });
      }
    };

    animFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [
    handleStartBenchmark,
    handleUpdateSettings,
    showToast,
    syncGraphicsSettingsToEngine,
  ]);

  const handleSpawnCustomGLTF = useCallback(async (url: string, label: string) => {
    const handles = engineRefs.current.worldHandles;
    if (!handles) return false;
    const ok = await handles.spawnOnlineAssetAtSanctuary(url, label);
    if (ok) {
      // Newly streamed materials must join the cascade shadow pass.
      engineRefs.current.registerCSM?.(handles.heroPedestalObject);
    }
    return ok;
  }, []);

  const cycleCameraMode = () => {
    setCameraMode((prev) => {
      const next: CameraMode =
        prev === 'third-person'
          ? 'first-person'
          : prev === 'first-person'
          ? 'free-fly'
          : 'third-person';
      cameraModeRef.current = next;
      showToast(`Camera Mode: ${next.toUpperCase()}`);
      return next;
    });
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-void font-sans select-none">
      {/* FULL-VIEWPORT 3D WEBGL2 CANVAS */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* HUD chrome - six responsive, safe-area-aware slots over the canvas */}
      <HudOverlay
        topLeft={
          <TelemetryHUD
            telemetry={telemetry}
            preset={settings.preset}
            debugMode={settings.debugMode}
            onSelectDebugMode={(mode: DebugRenderMode) =>
              handleUpdateSettings({ debugMode: mode })
            }
          />
        }
        topCenter={
          isBenchmarking ? (
            <BenchmarkProgressBanner
              progress={benchmarkProgress}
              stage={benchmarkStage}
              onStop={handleStopBenchmark}
            />
          ) : (
            <BiomeBar
              biome={telemetry.currentBiome}
              position={telemetry.playerPos}
              clock={formatClock(settings.timeOfDay)}
              toast={toastBanner}
            />
          )
        }
        topRight={
          <>
            <TopToolbar
              isBenchmarking={isBenchmarking}
              cameraMode={cameraMode}
              activeDrawer={activeDrawer}
              showSystem={showSystem}
              onRunBenchmark={handleStartBenchmark}
              onCycleCamera={cycleCameraMode}
              onToggleDrawer={toggleDrawerTab}
              onToggleSystem={toggleSystemPanel}
            />

            <InspectorDrawer
              activeTab={activeDrawer}
              onClose={() => setActiveDrawer(null)}
              onSwitchTab={toggleDrawerTab}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onApplyPreset={handleApplyPreset}
              assets={onlineAssets}
              onTeleportToCoords={handleTeleportToCoords}
              onSpawnCustomGLTF={handleSpawnCustomGLTF}
              wasmStats={telemetry.wasmStats}
            />

            {showSystem && (
              <SystemPanel
                profile={hardwareProfile}
                utilization={utilization}
                adaptive={adaptiveState}
                preset={settings.preset}
                onApplyPreset={handleApplyPreset}
                onToggleAdaptive={(on) => {
                  adaptiveRef.current.setEnabled(on);
                  adaptiveRef.current.reset();
                  setAdaptiveState({ ...adaptiveRef.current.state });
                  handleUpdateSettings({
                    renderScale: settingsRef.current.renderScale,
                  });
                }}
                onResetAdaptive={() => {
                  adaptiveRef.current.reset();
                  setAdaptiveState({ ...adaptiveRef.current.state });
                  handleUpdateSettings({
                    renderScale: settingsRef.current.renderScale,
                  });
                }}
                onClose={() => setShowSystem(false)}
              />
            )}
          </>
        }
        bottomLeft={
          <OpenWorldMinimap
            playerPos={telemetry.playerPos}
            headingDeg={telemetry.headingDeg}
            activeLandmarkId={activeLandmarkId}
            onFastTravel={handleFastTravelLandmark}
          />
        }
        bottomCenter={<ControlsPill cameraMode={cameraMode} />}
      />

      {/* AUTOMATED BENCHMARK RESULTS MODAL */}
      <BenchmarkResultModal
        report={benchmarkReport}
        onClose={() => setBenchmarkReport(null)}
        onReRun={handleStartBenchmark}
        onRunExtreme={() => {
          handleApplyPreset('EXTREME');
          setTimeout(() => handleStartBenchmark(), 150);
        }}
      />
    </div>
  );
}

export default App;
