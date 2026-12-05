# CLAUDE.md — working context cache

> Purpose: a durable memory of **what is in this project, what is true, what is
> unverified, and what is next**. Read this first after a context reset.
> Last updated: current iteration (RAGE-style time-of-day + hardware probing).

---

## 1. What this project is

A 3D open-world graphics testbed that runs entirely in a single `dist/index.html`
(React + Vite + Three.js UI, real Go WebAssembly game kernel). Its purpose is to
**show what browser graphics are achievable** on a given PC / tablet / phone, and
to let the user measure it (benchmark + live telemetry + system probe).

**The game is not written in Go end-to-end.** Rendering is Three.js/WebGL2.
Go (compiled to WASM) owns the world maths and runtime telemetry. This split is
deliberate and is stated honestly in the UI. See §4.

---

## 2. Repo layout

```
go/                          REAL Go source (compiled to WASM)
  go.mod
  main.go                    js/wasm entry: terrain height, biome, fidelity score,
                             spatial hash, runtime.ReadMemStats telemetry exports
  engine/renderer.go         solar ephemeris, Gerstner waves, PBR descriptors
  engine/assets_cc0.go       online-asset manifest with honest license strings

src/
  App.tsx                    scene boot, CSM shadows, post chain, controls, loop
  engine/
    goWasmBinary.ts          GENERATED: base64 of aetheria.wasm (do not hand-edit)
    aetheria.wasm            build artifact (2.1 MB)
    wasm_exec.js             official Go glue, copied from Go's misc/wasm
    wasmKernel.ts            instantiates the Go WASM, parity checks, honest stats
    goSource.ts              imports go/**.go as ?raw so the UI shows REAL source
    worldTerrain.ts          JS mirror of go/main.go terrain + custom GLSL sky/water
    worldObjects.ts          landmarks, foliage instancing, streamed glTF assets
    pbrGenerator.ts          procedural 512² Sobel normal/roughness/albedo + PMREM
    benchmarkAndPasses.ts    4-stage benchmark, presets, report
    gpuTimer.ts              EXT_disjoint_timer_query_webgl2 GPU frame timing
    timeOfDay.ts             RAGE-style 24h lighting colour ramps ("timecyc")
    systemProbe.ts           GPU/device detection + live utilisation sampling
    adaptiveQuality.ts       dynamic resolution scaler (frame-time budget)
  components/                TelemetryHUD, InspectorDrawer, MinimapAndBenchmarkModal,
                             SystemPanel
docs/
  UI_GUIDELINES.md           UI system: tokens, primitives, responsive rules,
                             how to add new UI components (read before UI work)
scripts/                     headless verification tooling (playwright)
  screenshot.mjs             one shot + console capture
  responsive-shots.mjs       4-viewport HUD verification (phone/tablet/desktop/ultrawide)
  diagnose.mjs               6 vantage points
  probe.mjs / probe2.mjs     A/B artifact isolation (water/fireflies/normals/shadows)
```

---

## 3. Verified facts (tested, not assumed)

- **Go toolchain**: `/tmp/go/bin/go` (go1.22.4 linux/amd64), downloaded from go.dev.
  Build command:
  `GOOS=js GOARCH=wasm go build -ldflags "-s -w" -o src/engine/aetheria.wasm .`
- **The Go WASM runs in the browser.** Headless Chromium reports
  `goReady: true`, `goVersion: go1.22.4`.
- **Go WASM batch foliage generation** (`go/main.go` `jsGenerateFoliageInstances`):
  Instance matrices/colors for ~5,000 trees/rocks/grass blades are generated in Go
  as Float32Arrays and transferred to JS in **one boundary crossing per InstancedMesh
  type** instead of one `setMatrixAt`/`setColorAt` call per instance. JS copies the
  typed arrays directly into `InstancedMesh.instanceMatrix` / `instanceColor` buffers.
  Falls back to per-instance JS generation if the kernel is offline. Verified parity:
  identical placement, scale, and color as the JS-only path.
- **Terrain parity Go ↔ JS**: max diff `7.1e-15` over 300 random points. The two
  implementations are byte-identical in constants; the app re-checks this on
  every load and displays the measured number in the HUD/inspector.
- **Light scattering**: sun-aligned crepuscular god-ray cones at the ruins
  (`worldObjects.ts` `updateGodRays`). Shafts re-orient per-frame toward the
  live sun direction; opacity modulated by sun elevation (strong at dawn/dusk,
  off at noon/night). Geometric only — no ray marching, ~6 additive cones,
  CPU-cheap. Verified at dawn/noon/dusk/night in `scripts/shots/ls_ruins_*.png`.
- **GPU color grade pass** (`src/engine/colorGradePass.ts`): single full-screen
  fragment shader post-process. Grades keyed to normalized time-of-day —
  neutral day, yellow-orange evening, deep blue night — with smoothstep
  blending between phases so colour shifts drift gradually like eye perception.
  Zero CPU per-pixel cost; togglable via `colorGradeEnabled`. Verified at
  dawn/noon/dusk/night in `scripts/shots/cg_ruins_*.png`.
- **Telemetry is real**: goroutines/heap/gc come from `runtime.ReadMemStats`;
  when the kernel is down the UI says `KERNEL OFFLINE` instead of faking numbers.
- **UI revamp complete**: token-driven design system (`src/index.css` `@theme`),
  reusable primitives (`src/components/ui/`), layout slots (`src/components/layout/HudOverlay.tsx`),
  all panels rewritten (TelemetryHUD, InspectorDrawer, SystemPanel, MinimapAndBenchmarkModal).
  Verified headless at phone/tablet/desktop/ultrawide via `scripts/responsive-shots.mjs` —
  zero page errors, no horizontal scroll, root font-size scales 14px → 16.5px.
- **Rendered and inspected** with headless Chromium (SwiftShader) — screenshots in
  `scripts/shots/`. Renderer string there is SwiftShader, so FPS numbers in those
  shots are meaningless; real GPUs are far faster.

## 4. Honest-label policy (do not regress)

Every claim in the UI must be backed by code:

| Claim | Reality |
|---|---|
| "Go WASM kernel live" | shown only when `goReady` is true |
| "Go↔JS Δ" | measured parity, printed in scientific notation |
| shadow "cascades" | real CSM (3 cascades, `three/examples/jsm/csm/CSM.js`), fallback to 1 light on failure |
| light shafts | "additive crepuscular shaft cones" — geometric, **not** raymarched |
| asset licenses | per-asset strings saying "see repo LICENSE"; only our own synthesised PBR is CC0 |
| benchmark timing | report states rAF is refresh-capped and shows GPU ms only when the timer query exists |
| triangle/draw counts | `renderer.info.autoReset=false`, reset once per frame so totals include every pass |
| responsive HUD | layouts verified at phone/tablet/desktop/ultrawide via `scripts/responsive-shots.mjs`; zero page errors, no horizontal scroll |

## 5. Known issues / next work

1. **Cascade shadows unverified visually** — CSM is constructed and materials are
   registered (`registerCSM`), but a screenshot at noon showed no obvious shadow
   blobs on the plaza. Verify with `probe2.mjs` (noon, low angle) and check
   `csm.lightDirection` convention (points *toward* the light).
2. **Firefly particles render as small white squares** — `PointsMaterial` has no
   sprite texture. Fix: circular alpha sprite canvas texture, smaller size.
3. **Stone tile grid** — albedo mortar pattern reads as bright tile joints at
   grazing angles. Normal map is already reduced (0.6); consider darkening joints.
4. Water foam/spec already retuned (was white static); keep an eye on it.
5. Terrain sparkle was fixed by dropping `normalScale` to 0.45 and roughness to 1.0.

## 6. Visual direction committed to

- **GTA SA / RAGE time-of-day look**: mood changes through *lighting colours*
  (sky zenith/horizon, fog, ambient, sun) from a keyed 24h table, not post FX.
  Evening must read clearly **orange** (`timeOfDay.ts` keyframes 17.4–19.8).
- Post-processing budget stays small: MSAA render target + UnrealBloom + OutputPass.
- Type: `Space Grotesk`/`Inter`/`JetBrains Mono`. Surface: dark instrument-panel
  HUD over a light, warm world. Accent cyan `#00F0FF`, green `#10B981`, amber `#F59E0B`.
- UI is token-driven and fully responsive: all colours/sizes come from `@theme`
  tokens in `src/index.css`, panels compose primitives from `src/components/ui/`,
  responsive behaviour lives in `useHudMode()`. Rules: `docs/UI_GUIDELINES.md`.

## 7. Commands

```bash
npm run build                      # single-file dist/index.html
python3 -m http.server 8099 -d dist
node scripts/screenshot.mjs http://127.0.0.1:8099/index.html scripts/shot.png 9000
node scripts/diagnose.mjs          # 6 vantage points
node scripts/probe.mjs             # A/B artifact isolation
GOOS=js GOARCH=wasm go build -ldflags "-s -w" -o src/engine/aetheria.wasm ./go
node /tmp/gen_wasm_ts.mjs          # re-embed wasm -> goWasmBinary.ts (if present)
```

Playwright + Chromium are installed (`~/.cache/ms-playwright`), system libs were
installed with apt (`libnss3 libnspr4 libgbm1 ...`). Launch args used:
`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --no-sandbox`.

## 8. Binding constraints

- Build is **single-file**: no external fetch at runtime. The WASM is base64-inlined
  (`goWasmBinary.ts`), never loaded from a URL.
- Tailwind v4: `src/index.css` must keep `@import "tailwindcss";`.
- Do not edit `vite.config.ts` or `package.json` by hand.
- `npm run build` is the only build gate — but always *look* at a screenshot
  before claiming something renders.
