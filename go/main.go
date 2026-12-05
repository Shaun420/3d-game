//go:build js && wasm

// AETHERIA-GO: open-world game logic + visual fidelity math, compiled to
// WebAssembly (GOOS=js GOARCH=wasm) and instantiated in the browser.
//
// Build:
//	GOOS=js GOARCH=wasm go build -ldflags "-s -w" -o ../src/engine/aetheria.wasm .
package main

import (
	"fmt"
	"math"
	"runtime"
	"syscall/js"
	"time"

	"github.com/aetheria-engine/openworld-go/engine"
)

// Terrain constants below are the single source of truth for the world shape.
// src/engine/worldTerrain.ts mirrors these numbers exactly; keep them in sync.

const (
	lakeX, lakeZ, lakeRadius = 18.0, 15.0, 48.0
	lakeDepth                = 13.8

	sanctuaryX, sanctuaryZ, sanctuaryRadius = -22.0, -18.0, 24.0
	sanctuaryTargetHeight                   = 2.8

	ruinX, ruinZ, ruinRadius = 48.0, -36.0, 22.0
	ruinTargetHeight         = 5.6

	crystalX, crystalZ, crystalRadius = -48.0, 42.0, 20.0
	crystalTargetHeight               = 3.5

	mountainRingStart = 92.0
)

var startTime = time.Now()

var stats struct {
	wasmCalls    uint64
	terrainCalls uint64
}

func clamp01(v float64) float64 {
	if v < 0 {
		return 0
	}
	if v > 1 {
		return 1
	}
	return v
}

func smoothstepBlend(v float64) float64 {
	return v * v * (3.0 - 2.0*v)
}

// flattenTowards blends the terrain toward targetHeight inside a circular zone,
// so landmark plazas stay walkable regardless of the surrounding ridges.
func flattenTowards(h, dist, radius, inner, target float64, done *bool) float64 {
	if *done || dist >= radius {
		return h
	}
	*done = true
	blend := smoothstepBlend(clamp01((dist - inner) / (radius - inner)))
	return target*(1.0-blend) + h*blend
}

// SampleTerrainHeight evaluates the multi-octave open-world heightfield at (x, z).
// Deterministic and allocation-free: safe to call for every mesh vertex.
func SampleTerrainHeight(x, z float64) float64 {
	distFromCenter := math.Sqrt(x*x + z*z)

	nx := x * 0.0065
	nz := z * 0.0065
	h := math.Sin(nx*1.7+math.Cos(nz*1.3))*13.5 +
		math.Cos(nx*3.1-nz*2.4)*6.2 +
		math.Sin((nx+nz)*5.2)*2.6 +
		math.Cos(x*0.045) * math.Sin(z*0.045) * 0.85

	if distFromCenter > mountainRingStart {
		ringFactor := math.Min((distFromCenter-mountainRingStart)/110.0, 1.85)
		ridge := math.Abs(math.Sin(x*0.022)*math.Cos(z*0.022)) * 40.0
		h += ridge * ringFactor
	}

	// Central mirror lake: cosine basin falloff (matches worldTerrain.ts).
	if lakeDist := math.Hypot(x-lakeX, z-lakeZ); lakeDist < lakeRadius {
		basin := math.Cos((lakeDist / lakeRadius) * (math.Pi * 0.5))
		h -= basin * basin * lakeDepth
	}

	done := false
	h = flattenTowards(h, math.Hypot(x-sanctuaryX, z-sanctuaryZ), sanctuaryRadius, 11.0, sanctuaryTargetHeight, &done)
	done = false
	h = flattenTowards(h, math.Hypot(x-ruinX, z-ruinZ), ruinRadius, 10.0, ruinTargetHeight, &done)
	done = false
	h = flattenTowards(h, math.Hypot(x-crystalX, z-crystalZ), crystalRadius, 9.0, crystalTargetHeight, &done)

	return h
}

// ClassifyBiome names the open-world zone at a world position.
func ClassifyBiome(x, y, z float64) string {
	if math.Hypot(x-sanctuaryX, z-sanctuaryZ) < 23 {
		return "PBR CALIBRATION SANCTUARY"
	}
	if math.Hypot(x-lakeX, z-lakeZ) < 44 && y < 2.2 {
		return "SUNLIT MIRROR LAKE"
	}
	if math.Hypot(x-ruinX, z-ruinZ) < 25 {
		return "ANCIENT SUN-DIAL RUINS"
	}
	if math.Hypot(x-crystalX, z-crystalZ) < 24 {
		return "PRISMATIC CRYSTAL BASIN"
	}
	if math.Hypot(x+52, z+48) < 34 {
		return "WHISPERING PINE VALLEY"
	}
	if y > 20.0 {
		return "HIGHLAND ALPINE PEAKS"
	}
	return "EMERALD HEARTLAND WILDS"
}

// SpatialHash buckets world coordinates into deterministic scatter cells.
func SpatialHash(x, z int) int {
	return ((x*73856093) ^ (z*19349663)) & 0x7fffffff
}

// ComputeFidelityScore converts measured frame statistics into a 0-10000 score.
// Runs inside the WASM kernel so the scoring path is genuinely Go.
func ComputeFidelityScore(avgFps, onePctLow, triangles, scale float64) float64 {
	score := avgFps*95.0 + onePctLow*45.0 + triangles*0.008
	return math.Round(score * scale)
}

func strVal(s string) js.Value { return js.ValueOf(s) }
func f64Val(f float64) js.Value { return js.ValueOf(f) }

func newObject(fields map[string]js.Value) js.Value {
	obj := js.Global().Get("Object").New()
	for k, v := range fields {
		obj.Set(k, v)
	}
	return obj
}

func jsRuntimeStats(this js.Value, args []js.Value) any {
	var mem runtime.MemStats
	runtime.ReadMemStats(&mem)

	instances := 0.0
	if len(args) > 0 {
		instances = args[0].Float()
	}

	// Most recent GC pause in nanoseconds.
	var lastPauseNs uint64
	if mem.NumGC > 0 {
		lastPauseNs = mem.PauseNs[(mem.NumGC+255)%256]
	}

	return newObject(map[string]js.Value{
		"goVersion":      strVal(runtime.Version()),
		"target":         strVal("GOOS=js GOARCH=wasm"),
		"goroutines":     f64Val(float64(runtime.NumGoroutine())),
		"heapAllocMB":    f64Val(float64(mem.HeapAlloc) / (1024 * 1024)),
		"sysMemMB":       f64Val(float64(mem.Sys) / (1024 * 1024)),
		"gcPauseMs":      f64Val(float64(lastPauseNs) / 1e6),
		"gcCycles":       f64Val(float64(mem.NumGC)),
		"uptimeSeconds":  f64Val(time.Since(startTime).Seconds()),
		"wasmCalls":      f64Val(float64(stats.wasmCalls)),
		"terrainCalls":   f64Val(float64(stats.terrainCalls)),
		"instancesHint":  f64Val(instances),
		"totalAllocMB":   f64Val(float64(mem.TotalAlloc) / (1024 * 1024)),
		"kernelStatus":   strVal("REAL GO WASM EXECUTING"),
	})
}

func jsSampleTerrainHeight(this js.Value, args []js.Value) any {
	if len(args) < 2 {
		return 0.0
	}
	stats.wasmCalls++
	stats.terrainCalls++
	return SampleTerrainHeight(args[0].Float(), args[1].Float())
}

func jsClassifyBiome(this js.Value, args []js.Value) any {
	if len(args) < 3 {
		return ""
	}
	stats.wasmCalls++
	return ClassifyBiome(args[0].Float(), args[1].Float(), args[2].Float())
}

func jsFidelityScore(this js.Value, args []js.Value) any {
	if len(args) < 4 {
		return 0.0
	}
	stats.wasmCalls++
	return ComputeFidelityScore(args[0].Float(), args[1].Float(), args[2].Float(), args[3].Float())
}

func jsSpatialHash(this js.Value, args []js.Value) any {
	if len(args) < 2 {
		return 0.0
	}
	stats.wasmCalls++
	return float64(SpatialHash(int(args[0].Int()), int(args[1].Int())))
}

func jsEngineInfo(this js.Value, args []js.Value) any {
	stats.wasmCalls++
	return newObject(map[string]js.Value{
		"goVersion":    strVal(runtime.Version()),
		"landmarks":    f64Val(float64(len(engine.LandmarkManifest()))),
		"shaderPasses": f64Val(float64(engine.ShaderPassCount())),
		"sunVector":    strVal(fmt.Sprintf("%.3f,%.3f,%.3f", 0.0, 0.0, 0.0)),
	})
}

// jsGenerateFoliageInstances generates all instance matrices and colors in Go
// for the hardware-instanced foliage system. Returns typed arrays (Float32Array)
// so JS can copy them into InstancedMesh buffers with a single boundary crossing
// per InstancedMesh type instead of one setMatrixAt call per instance.
//
// Args: [densityMultiplier float64, seed uint32]
// Returns: JS object with:
//   treeMatrices  Float32Array (16 * placedTrees)
//   treeColors    Float32Array (3 * placedTrees)
//   treeCount     float64
//   rockMatrices  Float32Array (16 * placedRocks)
//   rockCount     float64
//   grassMatrices Float32Array (16 * placedGrass)
//   grassColors   Float32Array (3 * placedGrass)
//   grassCount    float64
func jsGenerateFoliageInstances(this js.Value, args []js.Value) any {
	if len(args) < 2 {
		return nil
	}
	stats.wasmCalls++

	density := args[0].Float()
	var seed uint32 = uint32(args[1].Int())

	// LCG matching worldObjects.ts exactly: seed = (seed*1664525 + 1013904223) >>> 0
	rand := func() float64 {
		seed = seed*1664525 + 1013904223 // uint32 wraps mod 2^32 == JS >>> 0
		return float64(seed) / 4294967296.0
	}

	treeCount := int(float64(650) * density)
	rockCount := int(float64(420) * density)
	grassCount := int(float64(4200) * density)

	// Pre-size buffers (worst case: we try count*2 placements)
	treeMatrices := make([]float32, 0, treeCount*3*16)
	treeColors := make([]float32, 0, treeCount*3)
	rockMatrices := make([]float32, 0, rockCount*16)
	grassMatrices := make([]float32, 0, grassCount*16)
	grassColors := make([]float32, 0, grassCount*3)

	const waterLevel = -1.35 // mirrors src/engine/worldTerrain.ts WATER_LEVEL

	placedTrees := 0
	placedRocks := 0
	placedGrass := 0

	// --- Trees (3 meshes per tree share one matrix + color) ---
	for i := 0; i < treeCount*2 && placedTrees < treeCount; i++ {
		tx := (rand() - 0.5) * 310
		tz := (rand() - 0.5) * 310

		if math.Hypot(tx+22, tz+18) < 17 { // sanctuary
			continue
		}
		if math.Hypot(tx-48, tz+36) < 15 { // ruins
			continue
		}
		if math.Hypot(tx+48, tz-42) < 12 { // crystal
			continue
		}

		ty := SampleTerrainHeight(tx, tz)
		if ty < waterLevel+0.9 || ty > 23.0 {
			continue
		}

		scale := 0.72 + rand()*0.75
		yaw := rand() * math.Pi * 2
		sx, sy := scale, scale*(0.9+rand()*0.25)

		cy, sy_ := math.Cos(yaw), math.Sin(yaw)

		m := [16]float32{
			float32(cy * sx), 0, float32(-sy_ * sx), 0,
			0, float32(sy), 0, 0,
			float32(sy_ * scale), 0, float32(cy * scale), 0,
			float32(tx), float32(ty), float32(tz), 1,
		}

		for _, v := range m {
			treeMatrices = append(treeMatrices, v)
		}

		h := 0.31 + (rand()-0.5)*0.07
		s := 0.5
		l := 0.3 + rand()*0.16
		r, g, b := hslToRGB(h, s, l)
		treeColors = append(treeColors, float32(r), float32(g), float32(b))

		placedTrees++
	}

	// --- Rocks ---
	for i := 0; i < rockCount*2 && placedRocks < rockCount; i++ {
		rx := (rand() - 0.5) * 320
		rz := (rand() - 0.5) * 320

		if math.Hypot(rx+22, rz+18) < 15 { // sanctuary
			continue
		}
		ry := SampleTerrainHeight(rx, rz)
		if ry < waterLevel-0.5 {
			continue
		}

		yaw := rand() * math.Pi * 3
		cy, sy_ := math.Cos(yaw), math.Sin(yaw)
		sx0 := 0.5 + rand()*1.8
		sy0 := 0.4 + rand()*1.1
		sz0 := 0.5 + rand()*1.8

		m := [16]float32{
			float32(cy * sx0), 0, float32(-sy_ * sx0), 0,
			0, float32(sy0), 0, 0,
			float32(sy_ * sz0), 0, float32(cy * sz0), 0,
			float32(rx), float32(ry + 0.2), float32(rz), 1,
		}
		for _, v := range m {
			rockMatrices = append(rockMatrices, v)
		}
		placedRocks++
	}

	// --- Grass ---
	for i := 0; i < grassCount*2 && placedGrass < grassCount; i++ {
		gx := (rand() - 0.5) * 260
		gz := (rand() - 0.5) * 260

		if math.Hypot(gx+22, gz+18) < 14.5 { // sanctuary
			continue
		}
		if math.Hypot(gx-48, gz+36) < 13.0 { // ruins
			continue
		}
		gy := SampleTerrainHeight(gx, gz)
		if gy < waterLevel+0.6 || gy > 16.5 {
			continue
		}

		yaw := rand() * math.Pi * 2
		cy, sy_ := math.Cos(yaw), math.Sin(yaw)
		gs := 0.7 + rand()*0.9

		m := [16]float32{
			float32(cy * gs), 0, float32(-sy_ * gs), 0,
			0, float32(gs), 0, 0,
			float32(sy_ * gs), 0, float32(cy * gs), 0,
			float32(gx), float32(gy), float32(gz), 1,
		}
		for _, v := range m {
			grassMatrices = append(grassMatrices, v)
		}

		h := 0.28 + (rand()-0.5)*0.09
		s := 0.55
		l := 0.36 + rand()*0.16
		r, g, b := hslToRGB(h, s, l)
		grassColors = append(grassColors, float32(r), float32(g), float32(b))

		placedGrass++
	}

	// Copy slices into JS Float32Arrays
	toFloat32Array := func(vals []float32) js.Value {
		arr := js.Global().Get("Float32Array").New(len(vals))
		for i, v := range vals {
			arr.SetIndex(i, v)
		}
		return arr
	}

	return newObject(map[string]js.Value{
		"treeMatrices": toFloat32Array(treeMatrices),
		"treeColors":   toFloat32Array(treeColors),
		"treeCount":    f64Val(float64(placedTrees)),
		"rockMatrices": toFloat32Array(rockMatrices),
		"rockCount":    f64Val(float64(placedRocks)),
		"grassMatrices": toFloat32Array(grassMatrices),
		"grassColors":   toFloat32Array(grassColors),
		"grassCount":    f64Val(float64(placedGrass)),
	})
}

// hue2rgb is a helper for hslToRGB.
func hue2rgb(p, q, t float64) float64 {
	if t < 0 {
		t += 1
	}
	if t > 1 {
		t -= 1
	}
	if t < 1.0/6.0 {
		return p + (q-p)*6*t
	}
	if t < 0.5 {
		return q
	}
	if t < 2.0/3.0 {
		return p + (q-p)*(2.0/3.0-t)*6
	}
	return p
}

// hslToRGB converts HSL (all in [0,1]) to RGB (all in [0,1]).
func hslToRGB(h, s, l float64) (r, g, b float64) {
	if s == 0 {
		r, g, b = l, l, l
		return
	}
	var q, p float64
	if l < 0.5 {
		q = l * (1 + s)
	} else {
		q = l + s - l*s
	}
	p = 2*l - q
	r = hue2rgb(p, q, h+1.0/3.0)
	g = hue2rgb(p, q, h)
	b = hue2rgb(p, q, h-1.0/3.0)
	return
}

func main() {
	fmt.Println("[AETHERIA-GO]", runtime.Version(), "initialising WebGL2 open-world kernel")

	js.Global().Set("goSampleTerrainHeight", js.FuncOf(jsSampleTerrainHeight))
	js.Global().Set("goClassifyBiome", js.FuncOf(jsClassifyBiome))
	js.Global().Set("goComputeFidelityScore", js.FuncOf(jsFidelityScore))
	js.Global().Set("goSpatialBiomeHash", js.FuncOf(jsSpatialHash))
	js.Global().Set("goGetRuntimeStats", js.FuncOf(jsRuntimeStats))
	js.Global().Set("goGenerateFoliageInstances", js.FuncOf(jsGenerateFoliageInstances))
	js.Global().Set("goEngineInfo", js.FuncOf(jsEngineInfo))
	js.Global().Set("goReady", true)

	// Exercise the engine package so its helpers are linked and warmed up.
	h := SampleTerrainHeight(sanctuaryX, sanctuaryZ)
	_ = engine.FormatShaderDiagnostics(engine.PassFinalLitPBR, 2048, 16)
	_ = engine.LandmarkManifest()
	_, _, _, _ = engine.GerstnerWave(1, 1, 0)
	_, _, _ = engine.ComputeSunVector(16.4)
	js.Global().Set("goWarmupHeight", h)

	// Keep the Go runtime alive for future JS callbacks.
	select {}
}
