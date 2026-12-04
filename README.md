# AETHERIA — browser 3D open-world graphics testbed

A 3D open world you can fly through in the browser, built to answer one question:

> **What graphics can this device actually do?**

It renders a multi-biome world (PBR calibration sanctuary, mirror lake, ancient
ruins, pine valley, crystal basin) with a full graphics lab around it: real-time
telemetry, G-Buffer diagnostic views, a 4-stage fidelity benchmark, a hardware
probe, and a Go WebAssembly kernel that owns the world maths.

Runs as a single self-contained HTML file. No server, no install, no account.

---

## Feature list (in detail)

### Rendering

- **WebGL2 PBR pipeline** — metallic/roughness materials, image-based lighting
  from a procedurally generated PMREM environment map (sky, sun disc, ground).
- **Cascade shadow maps (CSM)** — three cascades from `three/addons/csm/CSM.js`,
  so near shadows stay crisp while the far cascade covers the open world.
  Falls back to a single shadow light if CSM cannot be constructed.
- **MSAA render targets (4x)** — the post-processing chain renders into
  multisampled HalfFloat targets, which removes the edge aliasing that
  `EffectComposer`'s default target leaves behind.
- **Post stack kept deliberately small** — `RenderPass → UnrealBloom → OutputPass`
  with ACES / AgX / Reinhard / Cineon / Linear tone mapping and exposure control.
- **Custom GLSL sky dome** — Rayleigh-ish zenith→horizon gradient, Mie sun halo
  and disc, procedural cirrus clouds, twinkling night stars.
- **Custom GLSL water** — multi-component Gerstner wave displacement with
  analytic normals, Fresnel sky reflection, sun glitter path, crest foam.
- **Procedural PBR textures** — 512² albedo + **Sobel tangent-space normal** +
  roughness sets synthesised at load (ancient masonry, alpine terrain detail).
- **GPU-instanced vegetation** — ~650 pines (3 meshes each), ~420 boulders and
  ~4200 grass blades in five `InstancedMesh` draws, with per-instance colour.
- **Crepuscular light shafts** — additive cone geometry at the sun-dial ruins
  (geometric, not raymarched — stated as such in the UI).
- **Streamed online glTF 2.0 assets** — Khronos Damaged Helmet and three.js
  example models (Flamingo, Parrot, Horse) streamed at runtime onto the
  PBR pedestal; any public `.gltf`/`.glb` URL can be pasted in and mounted.

### RAGE / console-era lighting (new)

- **24-hour time-of-day colour table ("timecyc")** — sky zenith/horizon, fog,
  ambient and sun colour + intensity are keyed over the day and blended per
  frame. The evening band (≈17:24–19:48) is a deep orange sunset that tints the
  whole world, exactly like GTA SA's colour ramps — done in lighting, **not**
  with screen post-processing.
- **Day/night balance** — a GTA SA-style blend that fades the world between day
  and night lighting around 05:30–06:50 and 19:20–20:50.
- **Orbit cycle** — optional 24h time lapse.

### Hardware awareness & optimisation (new)

- **GPU/device probe** — reads the WebGL renderer string (GPU model), core count,
  device memory, screen, max texture size, max anisotropy, timer-query and
  float-target support, and classifies the device into a quality tier with a
  written reason (e.g. "software renderer (no GPU acceleration)" → LOW).
- **Recommended preset applied on boot** — the tier picks the starting preset.
- **Adaptive quality scaler** — measures real frame time every frame; when it runs
  over the 60 fps budget it shrinks render scale (down to 58%) and grows back when
  there is headroom, the way GTA V's dynamic resolution holds a frame target.
- **Live utilisation panel** — FPS, CPU frame time, **GPU execution time**
  (`EXT_disjoint_timer_query_webgl2`), GPU load ratio, JS heap, draw calls,
  triangles, instance count, current vs adaptive render scale.
- **Quality presets** — LOW / MEDIUM / HIGH / ULTRA / EXTREME controlling render
  scale (50–125%), shadow map size (512–4096), foliage density (25–200%), bloom,
  god-rays, anisotropy.

### Telemetry & benchmark

- **Live telemetry HUD** — FPS, frame-time sparkline with 16.6 ms target line,
  1% low, GPU ms, triangles, draw calls, instances, Go heap, Go↔JS parity.
- **G-Buffer diagnostic views (keys 1–5)** — Lit PBR, Wireframe, World Normals,
  Albedo/Roughness (env off), Depth Fog.
- **4-stage automated benchmark (key B)** — a Catmull-Rom camera flight through
  PBR & reflections → GLSL water → shadow cascades & shafts → GPU-instanced
  foliage, producing a score, tier, average FPS, 1% low, per-stage FPS and a
  frame-time histogram. The report states how it was measured (rAF is
  refresh-capped; GPU ms is included only when the timer query is available).
- **Open-world radar + fast travel** — minimap with landmark pins, click to warp.

### Go engine (real, not decorative)

- **Compiled from `go/`** with `GOOS=js GOARCH=wasm go build -ldflags "-s -w"`.
- **Exports**: terrain heightfield, biome classifier, fidelity scoring, spatial
  hash, and runtime statistics straight from `runtime.ReadMemStats`.
- **Self-verifying** — on every load the app samples 300 world points and
  compares the Go and JS implementations of the heightfield, then displays the
  measured maximum difference (currently ~1e-14).
- **Go source inspector** — the drawer shows the actual `go/*.go` files, imported
  at build time via `?raw`, with copy and bundle download.

### Controls

`WASD` move · `Shift` sprint · `Space` jump · mouse drag look · `C` cycle camera
(third-person / first-person / free-fly) · `B` benchmark · `1–5` G-Buffer views ·
`V`/`G` drawers · `T` orbit cycle.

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

See `CLAUDE.md` for the implementation notes, verification status and roadmap.
