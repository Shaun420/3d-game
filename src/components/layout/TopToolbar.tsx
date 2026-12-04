import { Play, Camera, Sliders, Box, Code2, Cpu } from 'lucide-react';
import { Button } from '../ui';
import type { DrawerTab } from '../InspectorDrawer';
import { useHudMode } from '../../hooks/useHudMode';

export interface TopToolbarProps {
  isBenchmarking: boolean;
  cameraMode: string;
  activeDrawer: DrawerTab;
  showSystem: boolean;
  onRunBenchmark: () => void;
  onCycleCamera: () => void;
  onToggleDrawer: (tab: Exclude<DrawerTab, null>) => void;
  onToggleSystem: () => void;
}

/**
 * Quick-action toolbar, top-right.
 * Wraps to multiple rows on narrow screens instead of overflowing;
 * text labels collapse to icon-only buttons below md.
 */
export function TopToolbar({
  isBenchmarking,
  cameraMode,
  activeDrawer,
  showSystem,
  onRunBenchmark,
  onCycleCamera,
  onToggleDrawer,
  onToggleSystem,
}: TopToolbarProps) {
  const { showLabels } = useHudMode();

  return (
    <div className="pointer-events-auto flex max-w-[52vw] flex-wrap items-center justify-end gap-1 rounded-xl border border-white/10 bg-void/80 p-1 shadow-2xl shadow-black/40 backdrop-blur-md sm:max-w-none sm:gap-1.5 sm:p-1.5">
      <Button
        variant="primary"
        size="sm"
        onClick={onRunBenchmark}
        disabled={isBenchmarking}
        title="Run the 4-stage benchmark (Key B)"
        aria-label="Run benchmark"
      >
        <Play className="size-3.5 fill-current" />
        {showLabels && <span>RUN BENCHMARK</span>}
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={onCycleCamera}
        title="Switch camera mode (Key C)"
      >
        <Camera className="size-3.5 text-accent" />
        {showLabels && <span className="uppercase">{cameraMode}</span>}
      </Button>

      <Button
        variant="outline"
        tone="accent"
        size="sm"
        active={activeDrawer === 'graphics'}
        onClick={() => onToggleDrawer('graphics')}
        title="Graphics fidelity inspector (Key V)"
      >
        <Sliders className="size-3.5" />
        {showLabels && <span>FIDELITY</span>}
      </Button>

      <Button
        variant="outline"
        tone="lime"
        size="sm"
        active={activeDrawer === 'assets'}
        onClick={() => onToggleDrawer('assets')}
        title="CC0 asset streamer (Key G toggles source view)"
      >
        <Box className="size-3.5" />
        {showLabels && <span>ASSETS</span>}
      </Button>

      <Button
        variant="outline"
        tone="amber"
        size="sm"
        active={activeDrawer === 'go-source'}
        onClick={() => onToggleDrawer('go-source')}
        title="Go engine source viewer (Key G)"
      >
        <Code2 className="size-3.5" />
        {showLabels && <span>GO ENGINE</span>}
      </Button>

      <Button
        variant="outline"
        tone="plasma"
        size="sm"
        active={showSystem}
        onClick={onToggleSystem}
        title="System & utilisation panel"
      >
        <Cpu className="size-3.5" />
        {showLabels && <span>SYSTEM</span>}
      </Button>
    </div>
  );
}
