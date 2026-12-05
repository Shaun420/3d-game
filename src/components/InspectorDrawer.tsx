import React, { useState } from 'react';
import {
  Sliders, Sun, Sparkles, Box, Code2, Check, Copy, Download, Compass,
  UploadCloud, Layers,
} from 'lucide-react';
import {
  GraphicsSettings, QualityPresetName, ToneMappingOption,
} from '../engine/benchmarkAndPasses';
import { OnlineAssetEntry } from '../engine/worldObjects';
import { GoWasmRuntimeStats } from '../engine/wasmKernel';
import { GO_ENGINE_SOURCE_FILES, GO_BUILD_COMMAND } from '../engine/goSource';
import {
  Button, Dock, PanelSection, Segmented, Slider, StatCard, StatGrid, TogglePill, Badge,
} from './ui';

export type DrawerTab = 'graphics' | 'assets' | 'go-source' | null;

interface InspectorDrawerProps {
  activeTab: DrawerTab;
  onClose: () => void;
  onSwitchTab: (tab: Exclude<DrawerTab, null>) => void;
  settings: GraphicsSettings;
  onUpdateSettings: (partial: Partial<GraphicsSettings>) => void;
  onApplyPreset: (preset: QualityPresetName) => void;
  assets: OnlineAssetEntry[];
  onTeleportToCoords: (x: number, y: number, z: number, label: string) => void;
  onSpawnCustomGLTF: (url: string, label: string) => Promise<boolean>;
  wasmStats: GoWasmRuntimeStats;
}

const PRESET_NAMES: QualityPresetName[] = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA', 'EXTREME'];
const TONE_MAP_OPTIONS: ToneMappingOption[] = [
  'ACESFilmic', 'AgX', 'Reinhard', 'Cineon', 'Linear',
];
const SHADOW_SIZES = [512, 1024, 2048, 4096] as const;

const QUICK_ONLINE_GLTF_PRESETS = [
  {
    label: 'Khronos Damaged Helmet (PBR 2K)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/DamagedHelmet/glTF/DamagedHelmet.gltf',
  },
  {
    label: 'Stork Glider (example Morph GLB)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Stork.glb',
  },
  {
    label: 'Tropical Parrot (example GLB)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Parrot.glb',
  },
  {
    label: 'Bronze Horse Sculpture (example GLB)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Horse.glb',
  },
];

/**
 * Right-hand inspector dock with three tabs (fidelity / assets / Go source).
 * Renders through the Dock primitive: floating panel on desktop, bottom
 * sheet on phones.
 */
export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  activeTab,
  onClose,
  onSwitchTab,
  settings,
  onUpdateSettings,
  onApplyPreset,
  assets,
  onTeleportToCoords,
  onSpawnCustomGLTF,
  wasmStats,
}) => {
  const [selectedGoFileIdx, setSelectedGoFileIdx] = useState(0);
  const [copiedFile, setCopiedFile] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [spawningStatus, setSpawningStatus] = useState<string | null>(null);

  if (!activeTab) return null;

  const formatTimeOfDay = (t: number) => {
    const hours = Math.floor(t) % 24;
    const mins = Math.floor((t - Math.floor(t)) * 60);
    return String(hours).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
  };

  const handleCopyGoCode = () => {
    const file = GO_ENGINE_SOURCE_FILES[selectedGoFileIdx];
    navigator.clipboard.writeText(file.code);
    setCopiedFile(true);
    setTimeout(() => setCopiedFile(false), 1800);
  };

  const handleDownloadGoBundle = () => {
    const bundleText = GO_ENGINE_SOURCE_FILES.map(
      (f) =>
        '// ============================================================================' +
        '\n// FILE: ' + f.path +
        '\n// DESCRIPTION: ' + f.description +
        '\n// ============================================================================' +
        '\n\n' + f.code + '\n\n'
    ).join('\n');
    const blob = new Blob([bundleText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aetheria-openworld-go-engine.go.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSpawnAsset = async (url: string, label: string) => {
    if (!url.trim()) return;
    setSpawningStatus('Streaming ' + label + '...');
    const ok = await onSpawnCustomGLTF(url.trim(), label);
    if (ok) {
      setSpawningStatus('Mounted "' + label + '" on PBR Sanctuary Pedestal!');
      onTeleportToCoords(-22, 5.2, -18, 'PBR Calibration Sanctuary');
    } else {
      setSpawningStatus('Network/CORS blocked URL — kept high-poly PBR artifact.');
    }
    setTimeout(() => setSpawningStatus(null), 4000);
  };

  return (
    <Dock
      onClose={onClose}
      title={
        activeTab === 'graphics'
          ? 'Graphics Fidelity Lab'
          : activeTab === 'assets'
          ? 'CC0 Asset Streamer'
          : 'Go Engine Source'
      }
      icon={
        activeTab === 'graphics' ? (
          <Sliders className="size-4 text-accent" />
        ) : activeTab === 'assets' ? (
          <Box className="size-4 text-lime" />
        ) : (
          <Code2 className="size-4 text-amber" />
        )
      }
      ariaLabel="Inspector"
      headerRight={
        <div className="flex items-center gap-0.5 sm:hidden">
          <button
            type="button"
            onClick={() => onSwitchTab('graphics')}
            aria-label="Fidelity tab"
            className={`rounded p-1.5 ${activeTab === 'graphics' ? 'bg-accent/20 text-accent' : 'text-mute'}`}
          >
            <Sliders className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('assets')}
            aria-label="Assets tab"
            className={`rounded p-1.5 ${activeTab === 'assets' ? 'bg-lime/20 text-lime' : 'text-mute'}`}
          >
            <Box className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('go-source')}
            aria-label="Go source tab"
            className={`rounded p-1.5 ${activeTab === 'go-source' ? 'bg-amber/20 text-amber' : 'text-mute'}`}
          >
            <Code2 className="size-3.5" />
          </button>
        </div>
      }
    >
      {/* ================================================================ */}
      {/* TAB 1: GRAPHICS & SHADER LAB                                     */}
      {/* ================================================================ */}
      {activeTab === 'graphics' && (
        <>
          <PanelSection
            title="1. Master graphics preset"
            right={
              <span className="font-mono text-hud-3xs text-accent">
                {settings.shadowMapSize}px PCF • {(settings.renderScale * 100).toFixed(0)}% scale
              </span>
            }
          >
            <Segmented
              ariaLabel="Master graphics preset"
              cols={5}
              value={settings.preset}
              onChange={(v) => onApplyPreset(v as QualityPresetName)}
              options={PRESET_NAMES.map((p) => ({ value: p, label: p }))}
            />
          </PanelSection>

          <PanelSection
            title="2. Atmospheric & solar lighting"
            icon={<Sun className="size-3.5 text-amber" />}
            right={
              <span className="font-mono text-hud-xs font-semibold text-amber">
                {formatTimeOfDay(settings.timeOfDay)}
              </span>
            }
            className="border-t border-white/10 pt-3"
          >
            <Slider
              label="Time of day"
              tone="amber"
              min={0}
              max={23.95}
              step={0.05}
              value={settings.timeOfDay}
              onChange={(v) => onUpdateSettings({ timeOfDay: v })}
              format={formatTimeOfDay}
            />
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'DAWN', time: 6.35 },
                { label: 'NOON', time: 12.2 },
                { label: 'GOLDEN', time: 16.4 },
                { label: 'NIGHT', time: 22.8 },
              ].map((presetTime) => (
                <Button
                  key={presetTime.label}
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    onUpdateSettings({ timeOfDay: presetTime.time, autoTimeCycle: false })
                  }
                >
                  {presetTime.label}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <TogglePill
                label="Orbit cycle"
                tone="amber"
                checked={settings.autoTimeCycle}
                onChange={(v) => onUpdateSettings({ autoTimeCycle: v })}
              />
              <TogglePill
                label="God-rays"
                tone="accent"
                checked={settings.godRaysEnabled}
                onChange={(v) => onUpdateSettings({ godRaysEnabled: v })}
              />
              <TogglePill
                label="Color grade"
                tone="amber"
                checked={settings.colorGradeEnabled}
                onChange={(v) => onUpdateSettings({ colorGradeEnabled: v })}
              />
            </div>

            <div className="space-y-1 pt-1">
              <div className="flex justify-between font-mono text-hud-xs">
                <span className="text-mute">SHADOW MAP CASCADE</span>
                <span className="text-ink">
                  {settings.shadowsEnabled
                    ? settings.shadowMapSize + 'x' + settings.shadowMapSize
                    : 'DISABLED'}
                </span>
              </div>
              <Segmented
                ariaLabel="Shadow map resolution"
                cols={4}
                value={settings.shadowsEnabled ? String(settings.shadowMapSize) : ''}
                onChange={(v) =>
                  onUpdateSettings({
                    shadowMapSize: Number(v) as GraphicsSettings['shadowMapSize'],
                    shadowsEnabled: true,
                  })
                }
                options={SHADOW_SIZES.map((res) => ({
                  value: String(res),
                  label: res + 'px',
                }))}
              />
            </div>
          </PanelSection>

          <PanelSection
            title="3. Post-processing & tone mapping"
            icon={<Sparkles className="size-3.5 text-accent" />}
            className="border-t border-white/10 pt-3"
          >
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-hud-xs text-mute">
                <span>TONE MAPPING CURVE</span>
                <span className="text-accent">{settings.toneMapping}</span>
              </div>
              <Segmented
                ariaLabel="Tone mapping operator"
                cols={5}
                value={settings.toneMapping}
                onChange={(v) => onUpdateSettings({ toneMapping: v as ToneMappingOption })}
                options={TONE_MAP_OPTIONS.map((tm) => ({
                  value: tm,
                  label: tm.replace('Filmic', ''),
                }))}
              />
            </div>

            <Slider
              label="Exposure bias"
              min={0.45}
              max={2.1}
              step={0.05}
              value={settings.exposure}
              onChange={(v) => onUpdateSettings({ exposure: v })}
              format={(v) => v.toFixed(2) + ' EV'}
            />
            <Slider
              label="Unreal bloom intensity"
              min={0}
              max={1.4}
              step={0.04}
              value={settings.bloomEnabled ? settings.bloomStrength : 0}
              onChange={(v) =>
                onUpdateSettings({ bloomStrength: v, bloomEnabled: v > 0.01 })
              }
              format={(v) => (settings.bloomEnabled ? (v * 100).toFixed(0) + '%' : 'OFF')}
            />
            <Slider
              label="Atmospheric fog density"
              min={0.0005}
              max={0.009}
              step={0.0003}
              value={settings.fogDensity}
              onChange={(v) => onUpdateSettings({ fogDensity: v })}
              format={(v) => (v * 1000).toFixed(1)}
            />
          </PanelSection>

          <PanelSection
            title="4. Geometry & resolution stress"
            icon={<Layers className="size-3.5 text-lime" />}
            className="border-t border-white/10 pt-3"
          >
            <Slider
              label="Render resolution scale"
              tone="lime"
              min={0.5}
              max={1.5}
              step={0.05}
              value={settings.renderScale}
              onChange={(v) => onUpdateSettings({ renderScale: v })}
              format={(v) => (v * 100).toFixed(0) + '%'}
            />
            <Slider
              label="Instanced foliage density"
              tone="lime"
              min={0.25}
              max={2.0}
              step={0.15}
              value={settings.foliageDensity}
              onChange={(v) => onUpdateSettings({ foliageDensity: v })}
              format={(v) => (v * 100).toFixed(0) + '%'}
            />
          </PanelSection>
        </>
      )}

      {/* ================================================================ */}
      {/* TAB 2: FREE CC0 ONLINE 3D ASSETS STREAMER                        */}
      {/* ================================================================ */}
      {activeTab === 'assets' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-lime/30 bg-lime/10 p-2.5 text-hud-xs leading-relaxed text-dim">
            <div className="mb-0.5 text-hud-2xs font-bold uppercase tracking-wider text-lime">
              Live online glTF 2.0 asset streaming
            </div>
            Streams 3D models from the Khronos and three.js repositories and combines them
            with in-engine 512² Sobel tangent-space normal & roughness maps. Licenses vary
            by asset — each card states the source; verify its LICENSE file before shipping.
          </div>

          <div className="space-y-2">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="space-y-1.5 rounded-lg border border-white/10 bg-white/[0.03] p-2.5 transition-all hover:border-white/20"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-hud-xs font-bold text-white">{asset.name}</div>
                    <div className="font-mono text-hud-2xs text-mute">
                      {asset.category} • {asset.polyCount.toLocaleString()} tris
                    </div>
                  </div>
                  <Badge
                    tone={asset.status === 'loaded' ? 'lime' : asset.status === 'loading' ? 'amber' : 'accent'}
                    className="shrink-0"
                  >
                    {asset.status === 'loaded'
                      ? 'LIVE GLTF'
                      : asset.status === 'loading'
                      ? 'STREAMING'
                      : 'PBR READY'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-1 font-mono text-hud-3xs text-faint">
                  <span className="min-w-0 truncate">{asset.license}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onTeleportToCoords(
                        asset.worldLocation[0],
                        asset.worldLocation[1],
                        asset.worldLocation[2],
                        asset.name
                      )
                    }
                    className="pointer-coarse:h-9 pointer-coarse:px-2 flex shrink-0 cursor-pointer items-center gap-1 font-semibold text-accent hover:underline"
                  >
                    <Compass className="size-3" />
                    <span>INSPECT IN 3D</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-white/10 pt-2">
            <div className="flex items-center gap-1.5 text-hud-2xs font-bold uppercase tracking-wider text-accent">
              <UploadCloud className="size-3.5" />
              <span>Mount online glTF/GLB on sanctuary pedestal</span>
            </div>

            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-1.5">
              {QUICK_ONLINE_GLTF_PRESETS.map((item) => (
                <Button
                  key={item.label}
                  variant="ghost"
                  size="xs"
                  className="justify-start text-left"
                  onClick={() => handleSpawnAsset(item.url, item.label)}
                  title={'Stream ' + item.label}
                >
                  <span className="truncate">+ {item.label}</span>
                </Button>
              ))}
            </div>

            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="Paste any public .gltf / .glb URL..."
                aria-label="Custom glTF URL"
                className="min-w-0 flex-1 rounded border border-white/15 bg-steel px-2.5 py-1.5 font-mono text-hud-xs text-white placeholder-faint focus:border-accent focus:outline-none"
              />
              <Button variant="primary" size="sm" onClick={() => handleSpawnAsset(customUrl, 'Custom Online GLTF')}>
                LOAD
              </Button>
            </div>

            {spawningStatus && (
              <div className="rounded border border-lime/30 bg-lime/10 px-2.5 py-1.5 font-mono text-hud-2xs text-lime">
                {spawningStatus}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: GO ENGINE SOURCE & WEBASSEMBLY KERNEL                     */}
      {/* ================================================================ */}
      {activeTab === 'go-source' && (
        <div className="space-y-3">
          {/* Live Go WASM kernel status */}
          <div className="space-y-2 rounded-lg border border-amber/30 bg-amber/10 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-hud-2xs font-bold uppercase tracking-wider text-amber">
                Go WebAssembly runtime bridge
              </span>
              <Badge tone={wasmStats.wasmActive ? 'lime' : 'alert'}>
                {wasmStats.wasmActive ? 'WASM KERNEL LIVE' : 'KERNEL OFFLINE'}
              </Badge>
            </div>

            <div className="break-all rounded border border-white/5 bg-black/30 px-2 py-1.5 font-mono text-hud-2xs text-dim">
              {wasmStats.wasmActive
                ? wasmStats.goVersion + ' · ' + wasmStats.targetArch
                : wasmStats.kernelStatus}
            </div>

            <StatGrid cols={3}>
              <StatCard label="Goroutines" value={wasmStats.goroutines} />
              <StatCard
                label="Heap / sys"
                tone="lime"
                value={wasmStats.heapAllocMB.toFixed(2) + '/' + wasmStats.sysMemMB.toFixed(0) + ' MB'}
              />
              <StatCard
                label="GC cycles / pause"
                tone="accent"
                value={wasmStats.gcCycles + '/' + wasmStats.gcPauseMs.toFixed(2) + ' ms'}
              />
              <StatCard label="JS calls" value={wasmStats.wasmCalls.toLocaleString()} />
              <StatCard label="Calls/sec" value={wasmStats.wasmKernelCallsPerSec} />
              <StatCard
                label="GO↔JS Δh"
                tone={(wasmStats.terrainParityMaxDiff ?? 1) < 1e-6 ? 'lime' : 'alert'}
                value={
                  wasmStats.terrainParityMaxDiff !== null
                    ? wasmStats.terrainParityMaxDiff.toExponential(1)
                    : 'n/a'
                }
              />
            </StatGrid>

            <div className="font-mono text-hud-2xs text-mute">
              Heightfield: 300 sampled points compared Go ↔ JS every load.
              {wasmStats.biomeParityMismatches === 0
                ? ' Biomes identical.'
                : ' Biome mismatches: ' + wasmStats.biomeParityMismatches + '.'}
            </div>
          </div>

          {/* File selector chips */}
          <div className="flex flex-wrap gap-1">
            {GO_ENGINE_SOURCE_FILES.map((file, idx) => (
              <Button
                key={file.path}
                variant="outline"
                tone="amber"
                size="xs"
                active={selectedGoFileIdx === idx}
                onClick={() => setSelectedGoFileIdx(idx)}
              >
                {file.filename}
              </Button>
            ))}
          </div>

          {/* Selected file: description + actions + source */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 font-mono text-hud-2xs text-mute">
              <span className="min-w-0 truncate">
                {GO_ENGINE_SOURCE_FILES[selectedGoFileIdx].path}
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button variant="ghost" size="xs" onClick={handleCopyGoCode}>
                  {copiedFile ? (
                    <>
                      <Check className="size-3 text-lime" />
                      <span className="text-lime">COPIED</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      <span>COPY</span>
                    </>
                  )}
                </Button>
                <Button variant="outline" tone="amber" size="xs" active onClick={handleDownloadGoBundle}>
                  <Download className="size-3" />
                  <span>BUNDLE</span>
                </Button>
              </div>
            </div>

            <p className="text-hud-2xs leading-snug text-mute">
              {GO_ENGINE_SOURCE_FILES[selectedGoFileIdx].description}
            </p>

            <div className="break-all rounded border border-lime/30 bg-lime/10 px-2 py-1.5 font-mono text-hud-2xs text-lime">
              $ {GO_BUILD_COMMAND}
            </div>

            <pre className="custom-scrollbar max-h-[320px] overflow-auto rounded-lg border border-white/10 bg-abyss p-2.5 font-mono text-hud-2xs leading-relaxed text-[#E5E7EB]">
              <code>{GO_ENGINE_SOURCE_FILES[selectedGoFileIdx].code}</code>
            </pre>
          </div>
        </div>
      )}
    </Dock>
  );
};
