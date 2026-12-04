import React, { useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Cpu, Eye } from 'lucide-react';
import { DebugRenderMode, QualityPresetName } from '../engine/benchmarkAndPasses';
import { GoWasmRuntimeStats } from '../engine/wasmKernel';
import {
  Badge,
  Panel,
  PanelHeader,
  Segmented,
  Sparkline,
  StatCard,
  StatGrid,
  toneTextClass,
} from './ui';
import { useHudMode } from '../hooks/useHudMode';

export interface LiveTelemetryData {
  fps: number;
  frameTimeMs: number;
  /** GPU TIME_ELAPSED_EXT sample in ms; null when the extension is unavailable. */
  gpuFrameMs: number | null;
  onePercentLowFps: number;
  drawCalls: number;
  triangles: number;
  instances: number;
  sparklineMs: number[];
  playerPos: [number, number, number];
  headingDeg: number;
  currentBiome: string;
  wasmStats: GoWasmRuntimeStats;
}

interface TelemetryHUDProps {
  telemetry: LiveTelemetryData;
  preset: QualityPresetName;
  debugMode: DebugRenderMode;
  onSelectDebugMode: (mode: DebugRenderMode) => void;
}

const DEBUG_MODES: { id: DebugRenderMode; key: string; label: string }[] = [
  { id: 'final-pbr', key: '1', label: 'LIT PBR' },
  { id: 'wireframe', key: '2', label: 'WIREFRAME' },
  { id: 'normals', key: '3', label: 'NORMALS' },
  { id: 'roughness-unlit', key: '4', label: 'ALBEDO/ROUGH' },
  { id: 'depth-fog', key: '5', label: 'DEPTH FOG' },
];

/**
 * Live telemetry panel, top-left.
 * - Full instrument panel from sm up.
 * - On phones (< md) it collapses to an FPS chip with an expand toggle so
 *   the toolbar still fits beside it.
 * - Wrapped in React.memo so a 6 Hz tick that produces unchanged values does
 *   not force a full panel reconciliation.
 */
export const TelemetryHUD = React.memo<TelemetryHUDProps>(({
  telemetry,
  preset,
  debugMode,
  onSelectDebugMode,
}) => {
  const { isCompact } = useHudMode();
  const [expanded, setExpanded] = useState(false);
  const collapsed = isCompact && !expanded;

  const fpsTone = telemetry.fps >= 50 ? 'lime' : telemetry.fps >= 30 ? 'amber' : 'alert';

  return (
    <Panel className="max-h-full w-[15.5rem] max-w-full sm:w-[19rem]">
      <PanelHeader
        icon={<Activity className="size-3.5 text-accent" />}
        title={isCompact ? 'AETHERIA' : 'AETHERIA // GO-GL'}
        right={
          <div className="flex items-center gap-1.5">
            <Badge tone="accent">{preset}</Badge>
            {isCompact && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                aria-label={expanded ? 'Collapse telemetry' : 'Expand telemetry'}
                className="pointer-coarse:p-2 rounded p-1 text-mute transition-colors hover:text-white"
              >
                {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>
            )}
          </div>
        }
      />

      <div className="custom-scrollbar min-h-0 space-y-2 overflow-y-auto p-3">
        {/* Big FPS + frame pacing readout */}
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-mono text-hud-2xl font-bold tracking-tight tabular-nums ${toneTextClass[fpsTone]}`}
            >
              {telemetry.fps}
            </span>
            <span className="font-mono text-hud-2xs uppercase text-mute">FPS</span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 font-mono text-hud-2xs tabular-nums">
            <span
              className="text-ink"
              title="CPU frame pacing (rAF, capped by display refresh)"
            >
              {telemetry.frameTimeMs.toFixed(1)} ms
            </span>
            <Badge
              tone={telemetry.gpuFrameMs !== null ? 'plasma' : 'neutral'}
              title="GPU execution time via EXT_disjoint_timer_query_webgl2"
            >
              GPU {telemetry.gpuFrameMs !== null ? telemetry.gpuFrameMs.toFixed(1) : 'n/a'}
            </Badge>
            <Badge tone={fpsTone}>1%L {telemetry.onePercentLowFps}</Badge>
          </div>
        </div>

        {!collapsed && (
          <>
            {/* 60-frame frame-time sparkline */}
            <div className="rounded border border-white/5 bg-abyss/90 p-1.5">
              <div className="mb-0.5 flex justify-between text-hud-3xs font-mono text-faint">
                <span>FRAME TIME HISTORY (60F)</span>
                <span>TARGET 16.6MS</span>
              </div>
              <Sparkline
                data={telemetry.sparklineMs}
                target={16.6}
                className="h-[38px] w-full overflow-visible"
                title="Frame time history, last 60 frames"
              />
            </div>

            {/* GPU + Go/WASM counters */}
            <StatGrid cols={2}>
              <StatCard label="Triangles" value={(telemetry.triangles / 1000).toFixed(1) + 'K'} />
              <StatCard label="Draw calls" value={telemetry.drawCalls} />
              <StatCard
                label="Instances"
                value={telemetry.instances.toLocaleString()}
                tone="accent"
              />
              <StatCard
                icon={
                  <Cpu
                    className={`size-2.5 ${telemetry.wasmStats.wasmActive ? 'text-lime' : 'text-alert'}`}
                  />
                }
                label="Go WASM heap"
                tone={telemetry.wasmStats.wasmActive ? 'lime' : 'alert'}
                value={
                  telemetry.wasmStats.wasmActive
                    ? telemetry.wasmStats.heapAllocMB.toFixed(2) + ' MB'
                    : 'OFFLINE'
                }
              />
            </StatGrid>

            {/* Real kernel status + measured Go/JS terrain parity */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/10 pt-1.5 text-hud-3xs font-mono">
              <span className={telemetry.wasmStats.wasmActive ? 'text-lime' : 'text-alert'}>
                {telemetry.wasmStats.wasmActive
                  ? telemetry.wasmStats.goVersion +
                    ' LIVE · ' +
                    telemetry.wasmStats.goroutines +
                    ' GOROUTINES'
                  : telemetry.wasmStats.kernelStatus.slice(0, 40)}
              </span>
              <span className="tabular-nums text-mute">
                GO↔JS Δ{' '}
                {telemetry.wasmStats.terrainParityMaxDiff !== null
                  ? telemetry.wasmStats.terrainParityMaxDiff.toExponential(1)
                  : '—'}
              </span>
            </div>
          </>
        )}

        {/* G-Buffer / render-pass diagnostic switcher */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-hud-3xs font-mono text-mute">
            <span className="flex items-center gap-1 uppercase tracking-wider">
              <Eye className="size-3 text-accent" /> G-BUFFER DIAGNOSTIC VIEW
            </span>
            <span className="text-faint">KEYS [1-5]</span>
          </div>
          <Segmented
            ariaLabel="G-Buffer diagnostic view"
            tone="accent"
            value={debugMode}
            onChange={(v) => onSelectDebugMode(v as DebugRenderMode)}
            options={DEBUG_MODES.map((m) => ({
              value: m.id,
              label: m.label.split(' ')[0],
              title: 'Switch to ' + m.label + ' pass (Key ' + m.key + ')',
            }))}
          />
        </div>
      </div>
    </Panel>
  );
});