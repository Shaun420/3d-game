// Package engine holds the shared rendering math for the AETHERIA open-world
// engine: solar ephemeris, Gerstner water waves, PBR material descriptors and
// render-pass diagnostics. It compiles for js/wasm and for native targets.
package engine

import (
	"fmt"
	"math"
)

// RenderPassType enumerates G-Buffer and diagnostic render modes.
type RenderPassType int

const (
	PassFinalLitPBR RenderPassType = iota
	PassWireframeTopology
	PassWorldNormals
	PassRoughnessAlbedo
	PassDepthFog
)

// ShaderPassCount reports how many render passes the engine exposes.
func ShaderPassCount() int { return int(PassDepthFog) + 1 }

// PBRMaterial defines physically-based surface parameters.
type PBRMaterial struct {
	Name            string
	AlbedoHex       uint32
	Metallic        float32
	Roughness       float32
	NormalScale     float32
	Clearcoat       float32
	EmissiveHex     uint32
	EmissivePower   float32
	TextureResolution int
}

// ComputeSunVector returns the directional sun position for a 24h clock.
// Matches the JS implementation in src/engine/pbrGenerator.ts.
func ComputeSunVector(timeOfDay float64) (x, y, z float64) {
	solarAngle := ((timeOfDay - 6.0) / 24.0) * 2.0 * math.Pi
	elevation := math.Sin(solarAngle)
	azimuth := math.Cos(solarAngle)

	x = azimuth * 140.0
	y = math.Max(-35.0, elevation*135.0)
	z = math.Sin(solarAngle*0.7) * 90.0
	return x, y, z
}

// GerstnerWave evaluates displaced water surface height and normal at (x, z, t).
func GerstnerWave(x, z, timeSec float64) (height, nx, ny, nz float64) {
	w1 := math.Sin(x*0.24+timeSec*1.8) * 0.14
	w2 := math.Cos(z*0.31-timeSec*1.4) * 0.11
	w3 := math.Sin((x+z)*0.55+timeSec*2.6) * 0.05
	height = w1 + w2 + w3

	dx := 0.24*0.14*math.Cos(x*0.24+timeSec*1.8) + 0.55*0.05*math.Cos((x+z)*0.55+timeSec*2.6)
	dz := -0.31*0.11*math.Sin(z*0.31-timeSec*1.4) + 0.55*0.05*math.Cos((x+z)*0.55+timeSec*2.6)

	length := math.Sqrt(dx*dx + 1.0 + dz*dz)
	return height, -dx / length, 1.0 / length, -dz / length
}

// FormatShaderDiagnostics returns the active GLSL pipeline description.
func FormatShaderDiagnostics(pass RenderPassType, shadowRes int, anisotropy int) string {
	return fmt.Sprintf("GLSL 300 ES | Pass=%d | ShadowPCF=%dx%d | Aniso=%dx | ACES Filmic",
		pass, shadowRes, shadowRes, anisotropy)
}
