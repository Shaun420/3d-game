import React from 'react';
import { Activity, Cpu, Gauge, RefreshCw, Zap } from 'lucide-react';
import { HardwareProfile, LiveUtilization } from '../engine/systemProbe';
import { AdaptiveState } from '../engine/adaptiveQuality';
import { QUALITY_PRESETS, QualityPresetName } from '../engine/benchmarkAndPasses';
import {
  Badge,
  Button,
  Dock,
  Meter,
  PanelSection,
  Segmented,
  StatCard,
  StatGrid,
  TogglePill,
} from './ui';
import { cn } from '../utils/cn';

interface SystemPanelProps {
  profile: HardwareProfile | null;
  utilization: LiveUtilization | null;
  adaptive: AdaptiveState;
  preset: QualityPresetName;
  onApplyPreset: (p: QualityPresetName) => void;
  onToggleAdaptive: (on: boolean) => void;
  onResetAdaptive: () => void;
  onClose: () => void;
}

/** Local detail row - too specific to the hardware list to be a primitive. */
const Row: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono = true,
}) => (
  <div className="flex items-start justify-between gap-3 border-b border-white/5 py-1 last:border-0">
    <span className="shrink-0 text-hud-2xs uppercase tracking-wider text-mute">{label}</span>
    <span
      className={cn(
        'min-w-0 break-words text-right text-hud-2xs text-ink',
        mono && 'font-mono tabular-nums'
      )}
    >
      {value}
    </span>
  </div>
);

const PRESETS: QualityPresetName[] = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA', 'EXTREME'];

/** System & utilisation dock: hardware probe, live budgets, adaptive scaler. */
export const SystemPanel: React.FC<SystemPanelProps> = ({
  profile,
  utilization,
  adaptive,
  preset,
  onApplyPreset,
  onToggleAdaptive,
  onResetAdaptive,
  onClose,
}) => {
  return (
    <Dock
      onClose={onClose}
      title="System & Utilisation"
      icon={<Cpu className="size-4 text-plasma" />}
      ariaLabel="System and utilisation"
    >
      {/* Live utilisation */}
      <PanelSection
        title="Live utilisation"
        icon={<Activity className="size-3.5 text-accent" />}
      >
        <Meter
          label="CPU frame budget"
          tone="lime"
          value={utilization ? Math.min(1, utilization.frameTimeMs / 33) : 0}
          text={utilization ? utilization.frameTimeMs.toFixed(1) + ' ms' : '—'}
        />
        <Meter
          label="GPU frame time"
          tone="plasma"
          value={utilization?.gpuLoad ?? 0}
          text={
            utilization?.gpuTimeMs != null
              ? utilization.gpuTimeMs.toFixed(1) + ' ms'
              : 'timer query unavailable'
          }
        />
        <Meter
          label="JS heap"
          tone="amber"
          value={
            utilization?.jsHeapMB && utilization?.jsHeapLimitMB
              ? utilization.jsHeapMB / utilization.jsHeapLimitMB
              : 0
          }
          text={
            utilization?.jsHeapMB != null
              ? utilization.jsHeapMB.toFixed(0) +
                ' / ' +
                (utilization.jsHeapLimitMB?.toFixed(0) ?? '?') +
                ' MB'
              : 'not reported by this browser'
          }
        />

        <StatGrid cols={2} className="pt-1">
          <StatCard label="Draw calls" value={utilization?.drawCalls ?? '—'} />
          <StatCard
            label="Triangles"
            value={utilization ? (utilization.triangles / 1000).toFixed(1) + 'K' : '—'}
          />
          <StatCard
            label="Instances"
            tone="accent"
            value={utilization?.instances?.toLocaleString() ?? '—'}
          />
          <StatCard
            label="Render scale"
            tone="lime"
            value={
              utilization
                ? Math.round(utilization.renderScale * 100) +
                  '% × ' +
                  Math.round(utilization.adaptiveScale * 100) +
                  '%'
                : '—'
            }
          />
        </StatGrid>
      </PanelSection>

      {/* Adaptive scaler */}
      <PanelSection
        title="Adaptive quality"
        icon={<Gauge className="size-3.5 text-lime" />}
        right={<span className="font-mono text-hud-3xs text-faint">RAGE-STYLE FRAME BUDGET</span>}
      >
        <div className="flex items-center gap-2">
          <TogglePill
            label="Dynamic resolution"
            tone="lime"
            checked={adaptive.enabled}
            onChange={onToggleAdaptive}
            className="flex-1"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={onResetAdaptive}
            title="Reset adaptive scaler"
            aria-label="Reset adaptive scaler"
          >
            <RefreshCw className="size-3" />
          </Button>
        </div>

        <div className="rounded border border-white/5 bg-white/[0.03] px-2 py-1.5 font-mono text-hud-2xs text-mute">
          Scale {Math.round(adaptive.scale * 100)}% • target{' '}
          {adaptive.targetFrameMs.toFixed(1)} ms • {adaptive.adjustments} adjustments
          <br />
          <span className="text-dim">{adaptive.lastAdjustment}</span>
        </div>
      </PanelSection>

      {/* Detected hardware */}
      <PanelSection title="Detected hardware" icon={<Zap className="size-3.5 text-amber" />}>
        <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
          <Row label="GPU" value={profile?.gpuRenderer ?? 'detecting…'} mono={false} />
          <Row label="Vendor" value={profile?.gpuVendor ?? '—'} mono={false} />
          <Row
            label="Device class"
            value={profile ? (profile.isMobile ? 'mobile' : 'desktop') : '—'}
          />
          <Row label="CPU cores" value={String(profile?.cores ?? '—')} />
          <Row
            label="System memory"
            value={profile?.deviceMemoryGB ? profile.deviceMemoryGB + ' GB' : 'not reported'}
          />
          <Row
            label="Display"
            value={
              profile
                ? profile.screenW + '×' + profile.screenH + ' @' + profile.devicePixelRatio + 'x'
                : '—'
            }
          />
          <Row label="WebGL" value={profile ? (profile.webgl2 ? 'WebGL 2' : 'WebGL 1') : '—'} />
          <Row label="Max texture" value={profile ? profile.maxTextureSize + 'px' : '—'} />
          <Row label="Max MSAA" value={profile ? profile.maxSamples + '×' : '—'} />
          <Row label="Max anisotropy" value={profile ? profile.maxAnisotropy + '×' : '—'} />
          <Row
            label="GPU timer query"
            value={profile ? (profile.hasTimerQuery ? 'available' : 'unavailable') : '—'}
          />
        </div>

        <div className="rounded-lg border border-amber/30 bg-amber/10 px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-hud-2xs font-bold uppercase tracking-wider text-amber">
              Recommended tier
            </span>
            <Badge tone="amber">{profile?.tier ?? '—'}</Badge>
          </div>
          <div className="mt-0.5 text-hud-2xs text-dim">{profile?.tierReason}</div>
        </div>
      </PanelSection>

      {/* Quality preset */}
      <PanelSection title="Quality preset">
        <Segmented
          ariaLabel="Quality preset"
          cols={5}
          value={preset}
          onChange={(v) => onApplyPreset(v as QualityPresetName)}
          options={PRESETS.map((p) => ({ value: p, label: p }))}
        />
        <div className="font-mono text-hud-2xs leading-relaxed text-faint">
          {QUALITY_PRESETS[preset] &&
            'scale ' +
              Math.round((QUALITY_PRESETS[preset].renderScale ?? 1) * 100) +
              '% • shadows ' +
              (QUALITY_PRESETS[preset].shadowMapSize ?? '—') +
              'px • foliage ' +
              Math.round((QUALITY_PRESETS[preset].foliageDensity ?? 1) * 100) +
              '% • anisotropy ' +
              (QUALITY_PRESETS[preset].anisotropy ?? '—') +
              '×'}
        </div>
      </PanelSection>
    </Dock>
  );
};
