module github.com/aetheria-engine/openworld-go

go 1.22

// Supports dual-target compilation:
// 1. WebAssembly / WebGL2 Browser Target:
//    GOOS=js GOARCH=wasm go build -o public/aetheria.wasm ./cmd/aetheria
// 2. Native Desktop OpenGL 4.6 Target:
//    go build -tags native -o bin/aetheria ./cmd/aetheria
