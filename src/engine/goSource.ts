// The Go sources below are imported verbatim from ./go/ at build time, so the
// code shown in the inspector is exactly what was compiled to WebAssembly —
// there is no hand-copied duplicate that can drift.
import mainGo from '../../go/main.go?raw';
import rendererGo from '../../go/engine/renderer.go?raw';
import assetsGo from '../../go/engine/assets_cc0.go?raw';
import goMod from '../../go/go.mod?raw';

export interface GoSourceFile {
  filename: string;
  path: string;
  language: string;
  lines: number;
  description: string;
  code: string;
}

const countLines = (src: string): number => src.split('\n').length;

export const GO_ENGINE_SOURCE_FILES: GoSourceFile[] = [
  {
    filename: 'main.go',
    path: 'go/main.go',
    language: 'go',
    lines: countLines(mainGo),
    description:
      'GOOS=js GOARCH=wasm entry point. Registers syscall/js exports (terrain height, biome classifier, fidelity score, spatial hash, runtime stats), runs the parity probe against the JS mirror, and keeps the runtime alive with select {}.',
    code: mainGo,
  },
  {
    filename: 'renderer.go',
    path: 'go/engine/renderer.go',
    language: 'go',
    lines: countLines(rendererGo),
    description:
      'Shared rendering math: solar ephemeris vector, Gerstner water wave solver with analytic normals, PBR material descriptor and render-pass diagnostics.',
    code: rendererGo,
  },
  {
    filename: 'assets_cc0.go',
    path: 'go/engine/assets_cc0.go',
    language: 'go',
    lines: countLines(assetsGo),
    description:
      'Manifest of the freely licensed online assets streamed into the world, with license strings copied from the source repositories rather than assumed.',
    code: assetsGo,
  },
  {
    filename: 'go.mod',
    path: 'go/go.mod',
    language: 'go',
    lines: countLines(goMod),
    description: 'Module definition and the exact build commands for the wasm and native targets.',
    code: goMod,
  },
];

export const GO_BUILD_COMMAND =
  'GOOS=js GOARCH=wasm go build -ldflags "-s -w" -o src/engine/aetheria.wasm .';
