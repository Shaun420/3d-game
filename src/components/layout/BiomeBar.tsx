import { Compass, Sun } from 'lucide-react';

export interface BiomeBarProps {
  biome: string;
  position: [number, number, number];
  clock: string;
  toast: string | null;
}

/**
 * Top-centre strip: biome + coordinates + time of day (lg and up only),
 * with the toast banner beneath it (all sizes - it is the primary
 * feedback channel on phones).
 */
export function BiomeBar({ biome, position, clock, toast }: BiomeBarProps) {
  return (
    <>
      <div className="pointer-events-auto hidden items-center gap-4 rounded-xl border border-white/10 bg-void/78 px-4 py-2 font-mono text-hud-xs shadow-xl backdrop-blur-md lg:flex">
        <div className="flex items-center gap-1.5 font-bold text-accent">
          <Compass className="size-4" />
          <span>{biome}</span>
        </div>
        <span className="text-white/20">|</span>
        <div className="tabular-nums text-dim">
          XYZ: {position[0].toFixed(0)}, {position[1].toFixed(1)}, {position[2].toFixed(0)}
        </div>
        <span className="text-white/20">|</span>
        <div className="flex items-center gap-1 tabular-nums text-amber">
          <Sun className="size-3.5" />
          <span>{clock}</span>
        </div>
      </div>

      {toast && (
        <div className="pointer-events-none max-w-[92vw] rounded-full border border-white/10 bg-steel/85 px-3 py-1 text-center font-mono text-hud-2xs text-mute lg:max-w-[36rem]">
          {toast}
        </div>
      )}
    </>
  );
}
