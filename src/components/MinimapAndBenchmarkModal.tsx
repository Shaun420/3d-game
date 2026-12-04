import React from 'react';
import { MapPin, Award, Play, RotateCcw, X, Gauge, Sparkles, Square } from 'lucide-react';
import { WORLD_LANDMARKS, WorldLandmark } from '../engine/worldTerrain';
import { BenchmarkResultReport, BenchmarkStageInfo } from '../engine/benchmarkAndPasses';
import { Button, Panel, StatCard, StatGrid, Badge } from './ui';
import { useHudMode } from '../hooks/useHudMode';
import { cn } from '../utils/cn';

interface OpenWorldMinimapProps {
  playerPos: [number, number, number];
  headingDeg: number;
  activeLandmarkId: string | null;
  onFastTravel: (landmark: WorldLandmark) => void;
}

/** World radar + fast-travel landmark list. Radar scales down on phones and
 *  the landmark list becomes a horizontally scrollable chip row. */
export const OpenWorldMinimap: React.FC<OpenWorldMinimapProps> = ({
  playerPos,
  headingDeg,
  activeLandmarkId,
  onFastTravel,
}) => {
  const { isCompact } = useHudMode();
  const mapSize = isCompact ? 112 : 136;
  const worldSpan = 160; // -80..+80 radar range

  const toRadarXY = (wx: number, wz: number) => {
    const nx = Math.max(8, Math.min(mapSize - 8, ((wx + worldSpan / 2) / worldSpan) * mapSize));
    const ny = Math.max(8, Math.min(mapSize - 8, ((wz + worldSpan / 2) / worldSpan) * mapSize));
    return { x: nx, y: ny };
  };

  const playerPt = toRadarXY(playerPos[0], playerPos[2]);
  const lakePt = toRadarXY(18, 15);

  return (
    <div className="pointer-events-auto flex max-w-[92vw] flex-col gap-2 select-none sm:flex-row sm:items-end">
      {/* Radar */}
      <Panel className="p-2 sm:p-2.5">
        <div className="mb-1.5 flex items-center justify-between font-mono text-hud-3xs text-mute">
          <span className="font-bold uppercase tracking-wider text-accent">WORLD RADAR</span>
          <span className="tabular-nums">
            {Math.round(playerPos[0])}, {Math.round(playerPos[2])}
          </span>
        </div>

        <div
          className="relative overflow-hidden rounded-lg border border-white/10 bg-abyss"
          style={{ width: mapSize, height: mapSize }}
        >
          <svg width={mapSize} height={mapSize} className="absolute inset-0">
            <circle
              cx={mapSize / 2}
              cy={mapSize / 2}
              r={mapSize * 0.42}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
            <circle
              cx={mapSize / 2}
              cy={mapSize / 2}
              r={mapSize * 0.22}
              fill="none"
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="1"
            />
            <line
              x1={mapSize / 2}
              y1={0}
              x2={mapSize / 2}
              y2={mapSize}
              stroke="rgba(255,255,255,0.05)"
            />
            <line
              x1={0}
              y1={mapSize / 2}
              x2={mapSize}
              y2={mapSize / 2}
              stroke="rgba(255,255,255,0.05)"
            />
            {/* Mirror Lake footprint */}
            <circle
              cx={lakePt.x}
              cy={lakePt.y}
              r={26}
              fill="rgba(14, 165, 233, 0.16)"
              stroke="rgba(14, 165, 233, 0.35)"
              strokeWidth="1"
            />
          </svg>

          {/* Landmark pins */}
          {WORLD_LANDMARKS.map((lm) => {
            const pt = toRadarXY(lm.x, lm.z);
            const isActive = activeLandmarkId === lm.id;
            return (
              <button
                key={lm.id}
                type="button"
                onClick={() => onFastTravel(lm)}
                title={'Fast travel: ' + lm.name}
                aria-label={'Fast travel to ' + lm.name}
                style={{ left: pt.x - 6, top: pt.y - 6 }}
                className="pointer-coarse:scale-110 absolute flex h-3 w-3 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-125"
              >
                <span
                  className={`absolute h-2.5 w-2.5 rounded-full border border-black ${
                    isActive ? 'animate-ping opacity-75' : ''
                  }`}
                  style={{ backgroundColor: lm.color }}
                />
                <span
                  className="relative z-10 h-2 w-2 rounded-full"
                  style={{ backgroundColor: lm.color }}
                />
              </button>
            );
          })}

          {/* Player position + view cone */}
          <div
            style={{
              left: playerPt.x - 7,
              top: playerPt.y - 7,
              transform: 'rotate(' + headingDeg + 'deg)',
            }}
            className="pointer-events-none absolute flex h-3.5 w-3.5 items-center justify-center"
          >
            <div className="h-0 w-0 border-b-[10px] border-b-white border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent drop-shadow-[0_0_4px_#00F0FF]" />
          </div>
        </div>
      </Panel>

      {/* Fast-travel list (sm+) */}
      <Panel className="hidden w-[14.5rem] p-2.5 sm:block">
        <div className="mb-1.5 flex items-center justify-between font-mono text-hud-3xs text-mute">
          <span className="font-bold uppercase tracking-wider text-ink">GRAPHICS TEST ZONES</span>
          <span className="text-accent">FAST TRAVEL</span>
        </div>

        <div className="space-y-1">
          {WORLD_LANDMARKS.map((lm) => {
            const isNear = activeLandmarkId === lm.id;
            return (
              <button
                key={lm.id}
                type="button"
                onClick={() => onFastTravel(lm)}
                className={cn(
                  'flex w-full items-center justify-between rounded border px-2 py-1 text-left transition-all',
                  isNear
                    ? 'border-white/30 bg-white/12 text-white'
                    : 'border-transparent bg-white/[0.02] text-dim hover:border-white/15 hover:bg-white/[0.07]'
                )}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: lm.color }}
                  />
                  <div className="min-w-0 truncate">
                    <div className="truncate text-hud-2xs font-semibold">{lm.name}</div>
                    <div className="truncate font-mono text-hud-3xs text-mute">{lm.category}</div>
                  </div>
                </div>
                <MapPin className="ml-1 size-3 shrink-0 text-mute" />
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Landmark chips (phones) */}
      <div className="custom-scrollbar flex gap-1.5 overflow-x-auto sm:hidden">
        {WORLD_LANDMARKS.map((lm) => {
          const isNear = activeLandmarkId === lm.id;
          return (
            <button
              key={lm.id}
              type="button"
              onClick={() => onFastTravel(lm)}
              className={cn(
                'flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-hud-2xs transition-all',
                isNear
                  ? 'border-white/30 bg-white/12 text-white'
                  : 'border-white/10 bg-white/[0.03] text-dim'
              )}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: lm.color }} />
              <span className="whitespace-nowrap">{lm.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface BenchmarkProgressBannerProps {
  progress: number;
  stage: BenchmarkStageInfo;
  onStop: () => void;
}

export const BenchmarkProgressBanner: React.FC<BenchmarkProgressBannerProps> = ({
  progress,
  stage,
  onStop,
}) => (
  <Panel tone="accent" className="w-full max-w-[30rem] p-3.5">
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="size-2 shrink-0 animate-ping rounded-full bg-accent" />
        <span className="truncate font-mono text-hud-xs font-bold uppercase tracking-wider text-accent">
          {stage.name}
        </span>
      </div>
      <Button variant="danger" size="xs" onClick={onStop} className="shrink-0">
        <Square className="size-2.5 fill-current" />
        <span>ABORT</span>
      </Button>
    </div>

    <div className="mb-2 text-hud-xs text-dim">{stage.subtitle}</div>

    <div className="mb-1 h-2 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full bg-gradient-to-r from-accent via-lime to-amber transition-all duration-100"
        style={{ width: Math.round(progress * 100) + '%' }}
      />
    </div>

    <div className="flex justify-between font-mono text-hud-2xs text-mute">
      <span>SUBSYSTEM: {stage.focusMetric}</span>
      <span className="font-bold text-white">{Math.round(progress * 100)}% COMPLETE</span>
    </div>
  </Panel>
);

interface BenchmarkResultModalProps {
  report: BenchmarkResultReport | null;
  onClose: () => void;
  onReRun: () => void;
  onRunExtreme: () => void;
}

export const BenchmarkResultModal: React.FC<BenchmarkResultModalProps> = ({
  report,
  onClose,
  onReRun,
  onRunExtreme,
}) => {
  if (!report) return null;

  const stageNames = [
    '1. PBR & Reflections',
    '2. GLSL Water Shader',
    '3. Shadow Cascades',
    '4. GPU Foliage Stress',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-md sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-white/15 bg-void/95 text-ink shadow-[0_25px_80px_rgba(0,0,0,0.85)] sm:max-h-[86dvh] sm:max-w-[39rem] sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-accent/15 via-transparent to-lime/10 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Award className="size-5 shrink-0 text-accent" />
            <div className="min-w-0">
              <h2 className="truncate text-hud-sm font-bold uppercase tracking-wider text-white">
                AETHERIA // BENCHMARK REPORT
              </h2>
              <p className="truncate font-mono text-hud-2xs text-mute">
                Preset: {report.presetUsed} • Scale:{' '}
                {(report.renderScaleUsed * 100).toFixed(0)}% • Shadow map:{' '}
                {report.shadowMapUsed}px • Score by: {report.scoreComputedBy}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report"
            className="pointer-coarse:p-2.5 shrink-0 rounded-lg p-1.5 text-mute transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Score & tier */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-white/10 bg-steel p-4 sm:flex-row">
            <div className="text-center sm:text-left">
              <div className="font-mono text-hud-2xs uppercase tracking-widest text-mute">
                OVERALL VISUAL FIDELITY SCORE
              </div>
              <div className="mt-0.5 font-mono text-hud-2xl font-extrabold tracking-tight tabular-nums text-accent">
                {report.score.toLocaleString()}{' '}
                <span className="text-hud-sm font-normal text-mute">PTS</span>
              </div>
            </div>

            <div className="flex flex-col items-center sm:items-end">
              <Badge tone="lime">{report.tier}</Badge>
              <span className="mt-1 font-mono text-hud-2xs text-mute">
                {report.totalFrames} frames • {report.avgFrameTimeMs} ms avg
                {report.avgGpuMs !== null ? ' • GPU ' + report.avgGpuMs + ' ms' : ' • GPU n/a'}
              </span>
            </div>
          </div>

          {/* Headline metrics */}
          <StatGrid cols={4}>
            <StatCard label="Average FPS" value={report.avgFps + ' FPS'} tone="lime" />
            <StatCard label="1% low FPS" value={report.onePercentLowFps + ' FPS'} tone="amber" />
            <StatCard
              label="Peak triangles"
              value={(report.peakTriangles / 1000).toFixed(1) + 'K'}
            />
            <StatCard label="Peak draw calls" value={report.peakDrawCalls} tone="accent" />
          </StatGrid>

          {/* Per-stage breakdown */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-hud-xs font-bold uppercase tracking-wider text-mute">
              <Gauge className="size-3.5 text-accent" />
              <span>Subsystem performance (4 stages)</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {report.stageAvgFps.map((fps, idx) => {
                const pct = Math.min(100, Math.round((fps / 75) * 100));
                return (
                  <div
                    key={stageNames[idx]}
                    className="space-y-1 rounded-lg border border-white/10 bg-white/[0.02] p-2.5"
                  >
                    <div className="flex justify-between font-mono text-hud-xs">
                      <span className="text-dim">{stageNames[idx]}</span>
                      <span className="font-bold text-accent">{fps} FPS</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-accent" style={{ width: pct + '%' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Frame-time histogram */}
          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-hud-2xs text-mute">
              <span>FRAME-TIME DISTRIBUTION (MS)</span>
              <span>
                MIN {report.minFrameTimeMs} • MAX {report.maxFrameTimeMs}
              </span>
            </div>
            <div className="flex h-14 items-end gap-[2px] rounded-lg border border-white/10 bg-steel p-2">
              {report.frameHistoryMs.map((ms, i) => {
                const hPct = Math.min(100, Math.max(12, (ms / 36) * 100));
                const barColor =
                  ms <= 18 ? 'bg-lime' : ms <= 28 ? 'bg-amber' : 'bg-alert';
                return (
                  <div
                    key={i}
                    className={`flex-1 rounded-t opacity-85 ${barColor}`}
                    style={{ height: hPct + '%' }}
                    title={ms + ' ms'}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 px-4 py-3 sm:px-5">
          <Button variant="ghost" size="sm" onClick={onReRun}>
            <RotateCcw className="size-3.5" />
            <span>RE-RUN</span>
          </Button>
          <Button variant="outline" tone="amber" size="sm" active onClick={onRunExtreme}>
            <Sparkles className="size-3.5" />
            <span>EXTREME STRESS</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            <Play className="size-3.5 fill-current" />
            <span>CONTINUE</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
