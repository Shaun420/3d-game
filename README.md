# AETHERIA — browser 3D open-world graphics testbed

[![Build](https://img.shields.io/badge/build-npm%20run%20build-blue)](https://github.com/Shaun420/3d-game)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000000)](https://threejs.org/)
[![Go](https://img.shields.io/badge/Go-1.22-00ADD8?logo=go&logoColor=white)](https://go.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Playwright](https://img.shields.io/badge/Playwright-1.65-231F20)](https://playwright.dev/)

A 3D open world you can fly through in the browser, built to answer one question:

> **What graphics can this device actually do?**

It renders a multi-biome world (PBR calibration sanctuary, mirror lake, ancient ruins, pine valley, crystal basin) with a full graphics lab around it: real-time telemetry, G-Buffer diagnostic views, a 4-stage fidelity benchmark, a hardware probe, and a Go WebAssembly kernel that owns the world maths.

**Runs as a single self-contained HTML file.** No server, no install, no account.

---

## Scenes at a glance

Full-resolution (1920×1080) renders across biomes and times of day:

| PBR Calibration Sanctuary — noon | Mirror Lake — evening |
|---|---|
| <img src="scripts/shots/scene_sanctuary_noon.png" alt="Sanctuary noon" width="400"/> | <img src="scripts/shots/scene_lake_evening.png" alt="Lake evening" width="400"/> |

| Ancient Sun-Dial Ruins — night | Prismatic Crystal Basin — dawn |
|---|---|
| <img src="scripts/shots/scene_ruins_night.png" alt="Ruins night" width="400"/> | <img src="scripts/shots/scene_crystal_dawn.png" alt="Crystal dawn" width="400"/> |

The layout reflows from an icon-only bottom-sheet dock on phones to full instrument panels on desktop, with safe-area insets for notches and home indicators. See [`docs/UI_GUIDELINES.md`](docs/UI_GUIDELINES.md) for how to add new UI components.

More diagnostic screenshots live in [`scripts/shots/`](scripts/shots/).

---

## Light Scattering Showcase

God rays at the Ancient Sun-Dial Ruins across the day — shafts stream from the live sun direction and intensify at low elevation (dawn/dusk), fading at noon and night:

| Dawn — strong shafts | Noon — weak shafts |
|---|---|
| <img src="scripts/shots/ls_ruins_dawn.png" alt="Ruins dawn" width="400"/> | <img src="scripts/shots/ls_ruins_noon.png" alt="Ruins noon" width="400"/> |

| Dusk — strong orange shafts | Night — no shafts |
|---|---|
| <img src="scripts/shots/ls_ruins_dusk.png" alt="Ruins dusk" width="400"/> | <img src="scripts/shots/ls_ruins_night.png" alt="Ruins night" width="400"/> |

CPU-optimal: static cone meshes re-oriented per-frame toward the sun, opacity modulated by sun elevation. No ray marching, no per-pixel scattering.

---

## Color Grade Showcase

GPU post-process color grading that follows the eye's perception through the day — neutral at noon, yellow-orange at evening, deep blue at night. Smoothstep transitions blend between grades as the sun moves; no hard cuts, no CPU per-pixel math:

| Dawn — yellow | Noon — neutral |
|---|---|
| <img src="scripts/shots/cg_ruins_dawn.png" alt="Ruins dawn" width="400"/> | <img src="scripts/shots/cg_ruins_noon.png" alt="Ruins noon" width="400"/> |

| Dusk — orange | Night — blue |
|---|---|
| <img src="scripts/shots/cg_ruins_dusk.png" alt="Ruins dusk" width="400"/> | <img src="scripts/shots/cg_ruins_night.png" alt="Ruins night" width="400"/> |

CPU-optimal: single full-screen fragment shader pass — zero CPU per-pixel cost, togglable in the Graphics Fidelity Lab.

---

## Table of contents

- [Feature list](#feature-list)
- [Built with](#built-with)
- [Controls](#controls)
- [Building](#building)
- [Project structure](#project-structure)
- [Verification](#verification)
- [Honest-label policy](#honest-label-policy)

---

## Feature list

### Rendering

- **WebGL2 PBR pipeline** — metallic/roughness materials, image-based lighting from a procedurally generated PMREM environment map (sky, sun disc, ground).
- **Cascade shadow maps (CSM)** — three cascades from `three/addons/csm/CSM.js`, so near shadows stay crisp while the far cascade covers the open world. Falls back to a single shadow light if CSM cannot be constructed.
- **MSAA render targets (4x)** — the post-processing chain renders into multisampled HalfFloat targets, removing edge aliasing.
- **Post stack** — `RenderPass → UnrealBloom → OutputPass` with ACES / AgX / Reinhard / Cineon / Linear tone mapping and exposure control.
- **Custom GLSL sky dome** — Rayleigh-ish zenith→horizon gradient, Mie sun halo and disc, procedural cirrus clouds, twinkling night stars.
- **Custom GLSL water** — multi-component Gerstner wave displacement with analytic normals, Fresnel sky reflection, sun glitter path, crest foam.
- **Procedural PBR textures** — 512² albedo + Sobel tangent-space normal + roughness sets synthesised at load.
- **GPU-instanced vegetation** — ~650 pines, ~420 boulders and ~4200 grass blades in five `InstancedMesh` draws with per-instance colour.
- **Crepuscular light shafts** — sun-aligned additive cone geometry at the sun-dial ruins (geometric, not raymarched). Shafts rotate to stream from the live sun direction and intensify at dawn/dusk (low sun elevation), fading to nothing at noon and night. ~6 cones, CPU-cheap per-frame re-orientation only — no ray marching.
- **Streamed online glTF 2.0 assets** — Khronos Damaged Helmet and three.js example models streamed at runtime onto the PBR pedestal; any public `.gltf`/`.glb` URL can be pasted in and mounted.

### RAGE / console-era lighting (timecyc)

- **24-hour time-of-day colour table** — sky zenith/horizon, fog, ambient and sun colour + intensity keyed over the day and blended per frame. The evening band (≈17:24–19:48) is a deep orange sunset that tints the whole world — done in lighting, **not** with screen post-processing.
- **Day/night balance** — fades between day and night lighting around 05:30–06:50 and 19:20–20:50.
- **Orbit cycle** — optional 24h time lapse (`T`).

### Hardware awareness & optimisation

- **GPU/device probe** — reads the WebGL renderer string, core count, device memory, screen, max texture size, max anisotropy, timer-query and float-target support, then classifies the device into a quality tier with a written reason.
- **Recommended preset applied on boot** — the tier picks the starting preset.
- **Adaptive quality scaler** — measures real frame time every frame; when it runs over the 60 fps budget it shrinks render scale (down to 58%) and grows back when there is headroom, the way GTA V's dynamic resolution holds a frame target.
- **Live utilisation panel** — FPS, CPU frame time, **GPU execution time** (`EXT_disjoint_timer_query_webgl2`), GPU load ratio, JS heap, draw calls, triangles, instance count, current vs adaptive render scale.
- **Quality presets** — LOW / MEDIUM / HIGH / ULTRA / EXTREME controlling render scale (50–125%), shadow map size (512–4096), foliage density (25–200%), bloom, god-rays, anisotropy.

### Telemetry & benchmark

- **Live telemetry HUD** — FPS, frame-time sparkline with 16.6 ms target line, 1% low, GPU ms, triangles, draw calls, instances, Go heap, Go↔JS parity.
- **G-Buffer diagnostic views (keys 1–5)** — Lit PBR, Wireframe, World Normals, Albedo/Roughness (env off), Depth Fog.
- **4-stage automated benchmark (key B)** — camera flight through PBR & reflections → GLSL water → shadow cascades & shafts → GPU-instanced foliage, producing a score, tier, average FPS, 1% low, per-stage FPS and a frame-time histogram. The report states how it was measured (rAF is refresh-capped; GPU ms only when the timer query exists).
- **Open-world radar + fast travel** — minimap with landmark pins; click to warp.

### Go engine (real, not decorative)

- **Compiled from `go/`** with `GOOS=js GOARCH=wasm go build -ldflags "-s -w"`.
- **Exports**: terrain heightfield, biome classifier, fidelity scoring, spatial hash, and runtime statistics straight from `runtime.ReadMemStats`.
- **Self-verifying** — samples 300 world points on every load and compares Go vs JS implementations, then displays the measured maximum difference (~1e-14).
- **Go source inspector** — the drawer shows the actual `go/*.go` files, imported at build time via `?raw`, with copy and bundle download.

---

## Controls

| Key | Action |
|---|---|
| `WASD` | Move |
| `Shift` | Sprint |
| `Space` | Jump |
| Mouse drag | Look |
| `C` | Cycle camera (third-person / first-person / free-fly) |
| `B` | Run 4-stage benchmark |
| `1–5` | G-Buffer diagnostic views |
| `V` / `G` | Open / switch inspector drawers |
| `T` | Toggle orbit cycle |

---

## Built with

| Layer | Tech |
|---|---|
| Framework | React 19 + Vite 7 |
| Styling | Tailwind CSS 4 (token-driven `@theme`) |
| Rendering | Three.js 0.187 (WebGL2, CSM shadows, UnrealBloom) |
| Game kernel | Go 1.22 compiled to WebAssembly (`GOOS=js GOARCH=wasm`) |
| Verification | Playwright headless Chromium |
| Single-file build | vite-plugin-singlefile (`dist/index.html`) |

---

## Project structure

```
go/                          REAL Go source compiled to WASM
  main.go                    terrain height, biome, fidelity score, spatial hash,
                             runtime.ReadMemStats telemetry exports
  engine/renderer.go         solar ephemeris, Gerstner waves, PBR descriptors
  engine/assets_cc0.go       online-asset manifest with honest license strings
src/
  App.tsx                    scene boot, CSM shadows, post chain, controls, loop
  engine/
    worldTerrain.ts          JS mirror of go/main.go terrain + custom GLSL sky/water
    worldObjects.ts          landmarks, foliage instancing, streamed glTF assets
    pbrGenerator.ts          procedural 512² Sobel normal/roughness/albedo + PMREM
    benchmarkAndPasses.ts    4-stage benchmark, presets, report
    wasmKernel.ts            instantiates the Go WASM, parity checks, honest stats
    timeOfDay.ts             RAGE-style 24h lighting colour ramps ("timecyc")
    systemProbe.ts           GPU/device detection + live utilisation sampling
    adaptiveQuality.ts       dynamic resolution scaler (frame-time budget)
  components/ui/             shared primitives (Button, Panel, Badge, Meter, …)
  components/layout/         HudOverlay six-slot layout, TopToolbar, BiomeBar, ControlsPill
  TelemetryHUD.tsx           top-left instrument panel
  InspectorDrawer.tsx        right-hand dock (fidelity / assets / Go source)
  SystemPanel.tsx            right-hand dock (hardware + utilisation)
  MinimapAndBenchmarkModal.tsx bottom-left radar + benchmark UI
docs/
  UI_GUIDELINES.md           UI system: tokens, primitives, responsive rules,
                             how to add new UI components
scripts/                     headless verification tooling (Playwright)
  responsive-shots.mjs       4-viewport HUD verification
  screenshot.mjs / diagnose.mjs / probe.mjs / probe2.mjs
```

---

## Building

```bash
npm install
npm run build          # emits a single dist/index.html
python3 -m http.server 8099 -d dist
```

Rebuild the Go kernel after editing `go/`:

```bash
GOOS=js GOARCH=wasm go build -ldflags "-s -w" -o src/engine/aetheria.wasm ./go
```

See [`CLAUDE.md`](CLAUDE.md) for implementation notes, verification status and roadmap.

---

## Verification

Headless Chromium renders are captured at four viewpoints with [`scripts/responsive-shots.mjs`](scripts/responsive-shots.mjs). Before merging UI work:

1. `npx tsc --noEmit` — types
2. `npm run build` — single-file build
3. `node scripts/responsive-shots.mjs` — phone/tablet/desktop/ultrawide screenshots, zero page errors, no horizontal scroll

---

## Honest-label policy

Every claim in the UI is backed by code:

| Claim | Reality |
|---|---|
| "Go WASM kernel live" | shown only when `goReady` is true |
| "Go↔JS Δ" | measured parity, printed in scientific notation |
| Shadow cascades | real CSM (3 cascades), fallback to 1 light |
| Benchmark timing | report states rAF is refresh-capped; GPU ms only when the timer query exists |
| Responsive HUD | verified at phone/tablet/desktop/ultrawide via `scripts/responsive-shots.mjs` |