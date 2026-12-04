package engine

// CC0AssetDescriptor describes a freely licensed online 3D asset streamed
// into the open world at runtime.
type CC0AssetDescriptor struct {
	ID          string
	Name        string
	License     string
	SourceRepo  string
	URL         string
	PolyCount   int
	TextureMaps []string
}

// LandmarkManifest returns the free online assets used by the benchmark.
// License strings are reported as the source repository states them; verify
// each asset's LICENSE file before shipping a commercial build.
func LandmarkManifest() []CC0AssetDescriptor {
	return []CC0AssetDescriptor{
		{
			ID:          "khronos-damaged-helmet",
			Name:        "Khronos Damaged Helmet",
			License:     "See KhronosGroup/glTF-Sample-Models LICENSE (models vary)",
			SourceRepo:  "KhronosGroup glTF Sample Models",
			URL:         "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/DamagedHelmet/glTF-Binary/DamagedHelmet.glb",
			PolyCount:   14556,
			TextureMaps: []string{"Albedo", "Tangent Normal", "Metal-Roughness", "Emissive", "AO"},
		},
		{
			ID:          "threejs-example-animals",
			Name:        "three.js example animated animals",
			License:     "See three.js examples/models README (mixed sources)",
			SourceRepo:  "mrdoob/three.js examples/models/gltf",
			URL:         "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Flamingo.glb",
			PolyCount:   3720,
			TextureMaps: []string{"Vertex colour PBR", "Morph target animation"},
		},
		{
			ID:          "sobel-pbr-suite",
			Name:        "In-engine Sobel PBR texture suite",
			License:     "CC0 (synthesised in this project)",
			SourceRepo:  "aetheria-engine/pbr-synthesizer",
			URL:         "internal://sobel-pbr-pipeline",
			PolyCount:   0,
			TextureMaps: []string{"Albedo", "Sobel normal dX/dY", "Roughness"},
		},
	}
}
