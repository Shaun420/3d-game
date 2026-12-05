# AETHERIA UI Guidelines

How the interface is built, and how to extend it. Read this before adding or
modifying any UI component.

---

## 1. Architecture at a glance

    src/
      index.css                  Design tokens (@theme) + base styles + hud-safe utility
      hooks/
        useMediaQuery.ts         Reactive media query (SSR-safe initial value)
        useHudMode.ts            The ONE place that defines responsive HUD behaviour
      components/
        ui/                      Shared primitives (Button, Panel, Badge, Meter, ...)
          tone.ts                Semantic tones mapped to token classes
        layout/                  HUD chrome (HudOverlay slots, TopToolbar, BiomeBar, ControlsPill)
        TelemetryHUD.tsx         Top-left instrument panel
        InspectorDrawer.tsx      Right-hand dock (fidelity / assets / Go source tabs)
        SystemPanel.tsx          Right-hand dock (hardware + utilisation)
        MinimapAndBenchmarkModal.tsx  Bottom-left radar + benchmark UI

Layering rule: **panels compose primitives**; primitives compose tokens.
A panel should never invent its own button styles or colours.

---

## 2. Design tokens (src/index.css)

All colours, fonts and text sizes are Tailwind v4 `@theme` tokens. Use token
utilities, never raw hex:

    bg-void  bg-steel  bg-abyss          surfaces
    text-ink text-dim text-mute text-faint  text hierarchy
    accent / lime / amber / plasma / alert  semantic accents
    text-hud-3xs ... text-hud-2xl          HUD type scale (rem-based)

**Why rem?** The root font-size is fluid (`clamp(14px, 12.6px + 0.24vw, 16.5px)`),
so every rem-based size scales smoothly from a 320 px phone to a 4 K display.
Hardcoded `px` text breaks this - never use `text-[10px]` style values.

### Adding a colour
1. Add `--color-<name>: #hex;` under `@theme` in `src/index.css`.
2. If it is a new semantic role, extend `Tone` and the maps in
   `src/components/ui/tone.ts`.
3. Use it as `bg-<name>`, `text-<name>`, `border-<name>`.

### Adding a text size
Add `--text-hud-<name>: <rem>;` (plus `--text-hud-<name>--line-height:`).
Only add sizes you actually need - the scale is deliberately small.

---

## 3. Responsive rules

Breakpoints are Tailwind defaults; the *behaviour* lives in `useHudMode()`:

| Mode | Trigger | Behaviour |
|---|---|---|
| Compact | `< md` (768 px) | Telemetry collapses to an FPS chip (expandable), toolbar goes icon-only, docks become bottom sheets, minimap list becomes a scrollable chip row |
| Labels | `>= md` | Toolbar buttons may show text labels |
| Touch | `pointer: coarse` | All primitives enlarge to 44 px hit targets via the `pointer-coarse:` variant |

Rules every component must follow:

1. **Never overflow the viewport.** Fixed-width panels must pair a fixed width
   with `max-w-full` (or use `max-w-[92vw]`), and content must wrap/truncate.
2. **Bottom sheets on phones.** Any panel wider than ~360 px renders through
   the `Dock` primitive, which switches from floating panel (`sm:`) to
   full-width fixed bottom sheet (below `sm`).
3. **Safe areas.** Full-viewport chrome uses the `hud-safe` utility (gutter +
   `env(safe-area-inset-*)`). Never hardcode overlay padding.
4. **Fluid sizes.** Sizes that must adapt continuously use `clamp()`/vw or the
   rem scale - e.g. the radar's `mapSize` is chosen from `useHudMode()`.

---

## 4. Component inventory (src/components/ui)

Import from the barrel: `import { Button, Panel, Meter } from './ui';`

| Primitive | Purpose | Key props |
|---|---|---|
| `Panel` | Glass surface; always pointer-events-auto | `tone?: 'default' \| 'accent'` |
| `PanelHeader` | Title strip with icon + right slot | `icon, title, right` |
| `PanelSection` | Numbered section inside a panel body | `title, icon, right` |
| `Button` | All buttons | `variant: primary\|ghost\|outline\|danger, tone, active, size: xs\|sm\|md` |
| `Badge` | Status chip | `tone, title` |
| `StatGrid` / `StatCard` | Metric tiles | `cols: 2\|3\|4` / `label, value, tone, icon` |
| `Meter` | Labelled progress bar | `label, value (0..1), text, tone` |
| `Slider` | Labelled range input | `label, min, max, step, value, onChange, format, tone` |
| `Segmented` | Exclusive option switcher (presets, passes) | `options, value, onChange, tone, cols` |
| `TogglePill` | Labelled ON/OFF switch | `label, checked, onChange, tone` |
| `Sparkline` | Fluid-width SVG polyline | `data, min, max, target` |
| `Dock` | Inspector panel; bottom sheet on phones | `title, icon, onClose, widthClass` |
| `Modal` | Centre dialog; bottom sheet on phones; Esc/backdrop close | `open, onClose, title, subtitle, footer` |

**Tones** (`tone.ts`): `accent` cyan (interactive), `lime` (success/healthy),
`amber` (energy/warnings), `plasma` (GPU/memory), `alert` (danger/offline),
`neutral`. Pick by meaning, not aesthetics.

---

## 5. HUD layout system

`<HudOverlay>` renders six slots over the 3D canvas:

    topLeft: TelemetryHUD          topCenter: BiomeBar / BenchmarkProgressBanner
    topRight: TopToolbar + docks   bottomLeft: OpenWorldMinimap
                                   bottomCenter: ControlsPill

- The overlay root is `pointer-events-none`; every interactive surface opts in
  (`Panel` and `Dock` do this automatically).
- Slots are flex children - panels size themselves, the layout reflows.
- Docks (InspectorDrawer, SystemPanel) are **mutually exclusive**; App.tsx
  enforces this via `toggleDrawerTab` / `toggleSystemPanel`.

---

## 6. How to add a new UI component

### A. A one-off widget inside an existing panel
1. Build it from primitives inside the panel file.
2. If it is repeated more than once in the same panel, hoist it to a local
   `const Row: React.FC<...> = ...` **above** the panel component (see
   `SystemPanel.tsx` `Row`).
3. Use tokens only. No raw hex, no `text-[Npx]`.

### B. A reusable primitive
1. Create `src/components/ui/<Name>.tsx`:
   - Named export `Name` + `NameProps` interface.
   - Accept `className` and merge with `cn(...)` so callers can extend.
   - Touch targets: add `pointer-coarse:h-11` (or `h-10`) alongside the
     pointer size.
   - Accessibility: semantic element (`button` with `aria-pressed` /
     `role="switch"`, `input` with `aria-label`, `title` on icon-only
     controls).
   - Colour/tone: accept `tone?: Tone` and map via `tone.ts`.
2. Export it from `src/components/ui/index.ts`.
3. Add a row to the inventory table above.
4. Run `npx tsc --noEmit` and `npm run build`.

### C. A new HUD panel
1. Compose it from primitives; wrap it in `Panel` (floating card) or `Dock`
   (openable side panel).
2. Place it in an existing `HudOverlay` slot, or add a slot to `HudOverlay`
   and document it in section 5.
3. Wire its open/close through App.tsx (docks: add a `DrawerTab`-style union
   member or a boolean + a toggle handler that closes the other dock).
4. Check the four viewports (see section 8) before calling it done.

### D. A new toolbar action
1. Add a `Button` in `TopToolbar.tsx` with `variant="outline"`, a free
   `tone`, an icon, and `{showLabels && <span>LABEL</span>}`.
2. Keep `title` set - on compact screens the label hides and the tooltip +
   aria-label carry the meaning.

---

## 7. Accessibility & touch checklist

- [ ] Every icon-only control has `title` + `aria-label`.
- [ ] Toggle controls expose state (`aria-pressed` / `role="switch"` +
      `aria-checked`) - the primitives do this for you.
- [ ] Hit targets >= 44 px on touch (`pointer-coarse:` in primitives).
- [ ] Text contrast: `text-faint` only for decorative micro-labels; body text
      uses `text-ink`/`text-dim`/`text-mute`.
- [ ] Focus visible: `:focus-visible` outline is global; do not remove it.
- [ ] `prefers-reduced-motion` is honoured globally; do not add essential
      information conveyed only by animation.

---

## 8. Verification checklist (before merging UI work)

    npx tsc --noEmit          # types
    npm run build             # single-file build

Then look at the UI headlessly at four viewports (mobile portrait, tablet,
desktop, ultrawide) - see `scripts/responsive-shots.mjs`. Confirm: no
horizontal scroll, no overlapping panels, bottom sheets fit, toolbar wraps.

---

## 9. Do / Don't

DO: compose primitives; pick tones by meaning; keep widths fluid; test on
phone widths first (they break first).

DON'T: hardcode hex or px text sizes; add a second button style; place
interactive elements outside a `Panel`/`Dock` (they need pointer-events-auto);
let two docks be open at once on compact screens.

---

## 10. Go WASM batch operations (CPU offload)

Expensive per-instance CPU work should be done in Go WASM as **batched Float32Array
generation**, not as per-instance JS↔WASM calls. The JS↔WASM boundary is the
expensive part — amortize it by transferring whole arrays, not individual values.

### Pattern

1. **Go side** (`go/main.go`): Export a `js.FuncOf` that takes configuration
   (density, seed, etc.) and returns a JS object whose values are `Float32Array`s
   (matrices, colors, etc.). Use `js.Global().Get("Float32Array").New(len)` to
   create arrays and `arr.SetIndex(i, v)` to fill them.

2. **JS bridge** (`src/engine/wasmKernel.ts`): Add a `GoGlobals` entry and a
   `GoWasmBridge` method that calls the Go export and returns typed arrays.

3. **JS consumer** (`src/engine/worldObjects.ts`): Call the bridge, then copy the
   returned `Float32Array`s directly into `InstancedMesh.instanceMatrix.array` and
   `instanceColor` (create `InstancedBufferAttribute` if null) with `.set()`.

4. **Fallback**: Always keep a JS-only implementation for when the kernel is
   offline. Output must be identical between Go and JS paths.

### Rules

- **Batch, don't stream**: One `Float32Array` per `InstancedMesh` type, not one
  `setMatrixAt` call per instance.
- **Same LCG**: Go's `uint32` wrapping (`seed = seed*1664525 + 1013904223`) matches
  JS `>>> 0`. Use identical constants (water level, exclusion radii, height ranges)
  so Go and JS produce byte-identical output.
- **Column-major matrices**: Three.js `InstancedMesh.instanceMatrix` uses
  column-major `Float32Array[16]` per instance. Compute `T * R * S` in Go and lay
  out elements column-major.
- **No per-instance JS work in the hot path**: Random number generation, terrain
  sampling, exclusion-zone checks, and matrix construction all happen in Go.

---

## 10. Time-of-day performance pattern

Changing `timeOfDay` (slider drag, orbit cycle, preset) touches two tiers of
work with very different cost:

| Tier | What | Cost | Update frequency |
|------|------|------|------------------|
| Cheap | sun vector, sky/fog/ambient colours, shader uniforms | ~microseconds | every frame |
| Expensive | PMREM env-map cubemap rebuild, shadow map recreation | tens of ms | throttled |

### Rule: split them

1. **Cheap per-frame** — put in `updateSkyAndSunForTimeOfDay(tod)` (a
   `useCallback` with `[]` deps that only copies `Vector3`/`Color` values and
   sets uniforms). Call it every frame while `timeOfDay` changes so the sky
   never lags behind the slider.
2. **Expensive throttled** — keep in `syncGraphicsSettingsToEngine`, but gate
   the PMREM rebuild behind `lastPmremRebuildAt` so it runs at most once per
   second even when `timeOfDay` shifts constantly.
3. **Debounce rapid input** — slider time-of-day changes are debounced (~200
   ms) via `timeOfDayDebounceRef` so the expensive sync waits until the user
   stops dragging. Auto cycle (orbit) uses `lastSyncedHour` (>0.15 game-hour
   threshold) instead.

Never call `createProceduralEnvMap` or rebuild shadow cascades on every
slider tick — that's what caused the ~5s stutters and the freeze on fast
time-of-day changes.